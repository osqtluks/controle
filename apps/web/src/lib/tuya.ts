import "server-only";
import { createHash, createHmac, randomUUID } from "node:crypto";

/**
 * Cliente da nuvem Tuya (OpenAPI), usada pelas tomadas do app Smart Life / Tuya (ex.: Coibeu).
 * Assinatura HMAC-SHA256 do jeito da documentação "Sign requests for Cloud Authorization":
 *   stringToSign = MÉTODO \n SHA256(corpo) \n (cabeçalhos assinados) \n caminho?query
 *   token:   sign = HMAC(client_id + t + nonce + stringToSign)
 *   demais:  sign = HMAC(client_id + access_token + t + nonce + stringToSign)
 */

export const REGIOES: Record<string, { nome: string; host: string }> = {
  us: { nome: "América Ocidental (Brasil usa esta)", host: "https://openapi.tuyaus.com" },
  ueaz: { nome: "América Oriental", host: "https://openapi-ueaz.tuyaus.com" },
  eu: { nome: "Europa Central", host: "https://openapi.tuyaeu.com" },
  weaz: { nome: "Europa Ocidental", host: "https://openapi-weaz.tuyaeu.com" },
  cn: { nome: "China", host: "https://openapi.tuyacn.com" },
  in: { nome: "Índia", host: "https://openapi.tuyain.com" },
};

export interface Credenciais {
  regiao: string;
  access_id: string;
  access_secret: string;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const hmac = (s: string, chave: string) => createHmac("sha256", chave).update(s).digest("hex").toUpperCase();

// Token vale ~2 h; guarda por conta (access_id) enquanto o servidor estiver de pé.
const tokens = new Map<string, { token: string; expira: number }>();

async function chamar<T>(c: Credenciais, metodo: "GET" | "POST" | "PUT" | "DELETE", caminho: string, corpo?: unknown, comToken = true): Promise<T> {
  const host = REGIOES[c.regiao]?.host;
  if (!host) throw new Error("Região da Tuya inválida.");
  const texto = corpo === undefined ? "" : JSON.stringify(corpo);
  const t = Date.now().toString();
  const nonce = randomUUID();
  const aAssinar = [metodo, sha256(texto), "", caminho].join("\n");
  const token = comToken ? await obterToken(c) : "";
  const sign = hmac(c.access_id + token + t + nonce + aAssinar, c.access_secret);
  const r = await fetch(host + caminho, {
    method: metodo,
    headers: {
      client_id: c.access_id,
      sign,
      t,
      nonce,
      sign_method: "HMAC-SHA256",
      ...(comToken ? { access_token: token } : {}),
      "Content-Type": "application/json",
    },
    body: corpo === undefined ? undefined : texto,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const j = (await r.json().catch(() => null)) as { success?: boolean; result?: T; msg?: string; code?: number } | null;
  if (!j) throw new Error(`A Tuya respondeu ${r.status} sem conteúdo.`);
  if (!j.success) {
    if (j.code === 1010 || j.code === 1011) tokens.delete(c.access_id); // token vencido/inválido
    throw new Error(traduzir(j.code, j.msg));
  }
  return j.result as T;
}

async function obterToken(c: Credenciais): Promise<string> {
  const guardado = tokens.get(c.access_id);
  if (guardado && guardado.expira > Date.now() + 60_000) return guardado.token;
  const r = await chamar<{ access_token: string; expire_time: number }>(c, "GET", "/v1.0/token?grant_type=1", undefined, false);
  tokens.set(c.access_id, { token: r.access_token, expira: Date.now() + r.expire_time * 1000 });
  return r.access_token;
}

function traduzir(code: number | undefined, msg: string | undefined): string {
  const conhecidos: Record<number, string> = {
    1004: "Assinatura recusada: confira o Access Secret.",
    1010: "Token inválido; tente de novo.",
    1011: "Token vencido; tente de novo.",
    1106: "Sem permissão para esse aparelho: ele está vinculado ao projeto (Link App Account)?",
    2001: "Aparelho desconectado da internet.",
    2008: "Comando não aceito por esse aparelho (confira o código, ex.: switch_1).",
    2009: "Access ID não encontrado: confira o Access ID e a região (data center) do projeto.",
    28841105: "Projeto sem permissão para essa função: ative o serviço “IoT Core” no projeto da Tuya.",
  };
  const original = `${msg ?? "erro desconhecido"}${code ? ` · código ${code}` : ""}`;
  return code !== undefined && conhecidos[code] ? `${conhecidos[code]} (Tuya: ${original})` : `Tuya: ${original}`;
}

export interface EstadoTomada {
  online: boolean | null;
  ligada: boolean | null;
  /** Segundos que faltam no timer (contagem regressiva) dessa saída; 0 = sem timer. */
  contagemS: number | null;
  potenciaW: number | null;
  tensaoV: number | null;
  correnteMa: number | null;
}

/** Lê o estado de um aparelho (liga/desliga e, se a tomada mede, potência/tensão/corrente). */
export async function estado(c: Credenciais, deviceId: string, codigo: string): Promise<EstadoTomada> {
  const st = await chamar<{ code: string; value: unknown }[]>(c, "GET", `/v1.0/iot-03/devices/${encodeURIComponent(deviceId)}/status`);
  const v = (k: string) => st.find((x) => x.code === k)?.value;
  const num = (k: string, div: number) => (typeof v(k) === "number" ? (v(k) as number) / div : null);
  return {
    online: null,
    ligada: typeof v(codigo) === "boolean" ? (v(codigo) as boolean) : null,
    contagemS: typeof v(codigoContagem(codigo)) === "number" ? (v(codigoContagem(codigo)) as number) : null,
    potenciaW: num("cur_power", 10),
    tensaoV: num("cur_voltage", 10),
    correnteMa: num("cur_current", 1),
  };
}

/** Interruptores do aparelho (régua tem switch_1, switch_2…; algumas tomadas usam "switch"), com o estado atual. */
export async function interruptores(c: Credenciais, deviceId: string): Promise<{ codigo: string; ligado: boolean }[]> {
  const st = await chamar<{ code: string; value: unknown }[]>(c, "GET", `/v1.0/iot-03/devices/${encodeURIComponent(deviceId)}/status`);
  return st
    .filter((x) => /^switch(_\d+|_usb\d*)?$/.test(x.code) && typeof x.value === "boolean")
    .map((x) => ({ codigo: x.code, ligado: x.value as boolean }));
}

/** Timer (contagem regressiva) da saída: switch_2 → countdown_2. Ao chegar a zero, a saída inverte (ligada desliga, desligada liga). */
export const codigoContagem = (codigo: string) => {
  const n = /^switch_(\d+)$/.exec(codigo)?.[1];
  return `countdown_${n ?? "1"}`;
};

export async function contagem(c: Credenciais, deviceId: string, codigo: string, segundos: number): Promise<void> {
  await chamar<boolean>(c, "POST", `/v1.0/iot-03/devices/${encodeURIComponent(deviceId)}/commands`, {
    commands: [{ code: codigoContagem(codigo), value: Math.max(0, Math.min(86400, Math.round(segundos))) }],
  });
}

/** Agendamento guardado na nuvem da Tuya (roda mesmo com o sistema fechado). */
export interface Agendamento {
  id: string;
  nome: string;
  /** "HH:mm" */
  hora: string;
  /** 7 dígitos 0/1, domingo → sábado; "0000000" = uma vez só (na `data`). */
  dias: string;
  data: string | null;
  ativo: boolean;
  acoes: { codigo: string; valor: unknown }[];
}

type TimerTuya = { timer_id?: string; time_id?: string; alias_name?: string; time: string; loops?: string; date?: string; enable?: boolean; functions?: { code: string; value: unknown }[] };

export async function listarAgendamentos(c: Credenciais, deviceId: string): Promise<Agendamento[]> {
  const r = await chamar<TimerTuya[] | { list?: TimerTuya[] }>(c, "GET", `/v2.0/cloud/timer/device/${encodeURIComponent(deviceId)}`);
  const lista = Array.isArray(r) ? r : (r?.list ?? []);
  return lista.map((x) => ({
    id: String(x.timer_id ?? x.time_id ?? ""),
    nome: x.alias_name ?? "",
    hora: x.time,
    dias: x.loops && /^[01]{7}$/.test(x.loops) ? x.loops : "0000000",
    data: x.date && x.date !== "00000000" ? x.date : null,
    ativo: x.enable !== false,
    acoes: (x.functions ?? []).map((f) => ({ codigo: f.code, valor: f.value })),
  }));
}

export async function criarAgendamento(
  c: Credenciais,
  deviceId: string,
  a: { nome: string; hora: string; dias: string; data: string | null; codigo: string; valor: boolean },
): Promise<string> {
  const corpo: Record<string, unknown> = {
    alias_name: a.nome.slice(0, 40),
    time: a.hora,
    timezone_id: "America/Sao_Paulo",
    functions: [{ code: a.codigo, value: a.valor }],
  };
  if (a.dias !== "0000000") corpo.loops = a.dias;
  else if (a.data) corpo.date = a.data;
  const r = await chamar<{ timer_id?: string; time_id?: string } | string>(c, "POST", `/v2.0/cloud/timer/device/${encodeURIComponent(deviceId)}`, corpo);
  return typeof r === "string" ? r : String(r?.timer_id ?? r?.time_id ?? "");
}

export async function apagarAgendamento(c: Credenciais, deviceId: string, timerId: string): Promise<void> {
  const id = encodeURIComponent(timerId);
  // Sem corpo: com o corpo { timer_ids } a Tuya responde "success" mas NÃO apaga (conferido no API Explorer em 08/12/2026).
  await chamar<boolean>(c, "DELETE", `/v2.0/cloud/timer/device/${encodeURIComponent(deviceId)}/batch?timer_ids=${id}`);
}

export async function ativarAgendamento(c: Credenciais, deviceId: string, timerId: string, ativo: boolean): Promise<void> {
  await chamar<boolean>(c, "PUT", `/v2.0/cloud/timer/device/${encodeURIComponent(deviceId)}/state`, { timer_id: timerId, enable: ativo });
}

/** Liga ou desliga. */
export async function comandar(c: Credenciais, deviceId: string, codigo: string, ligar: boolean): Promise<void> {
  await chamar<boolean>(c, "POST", `/v1.0/iot-03/devices/${encodeURIComponent(deviceId)}/commands`, { commands: [{ code: codigo, value: ligar }] });
}

/** Aparelhos vinculados ao projeto (para escolher na hora de cadastrar). */
export async function listarAparelhos(c: Credenciais): Promise<{ id: string; nome: string; online: boolean; categoria: string }[]> {
  const r = await chamar<{ id: string; name: string; isOnline: boolean; category: string }[]>(c, "GET", "/v2.0/cloud/thing/device?page_size=20");
  return (r ?? []).map((d) => ({ id: d.id, nome: d.name, online: d.isOnline, categoria: d.category }));
}

/** Testa as chaves pedindo um token. */
export async function testar(c: Credenciais): Promise<void> {
  tokens.delete(c.access_id);
  await obterToken(c);
}
