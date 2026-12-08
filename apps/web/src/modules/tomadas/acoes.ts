"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  apagarAgendamento,
  ativarAgendamento,
  comandar,
  contagem,
  criarAgendamento,
  estado,
  interruptores,
  listarAgendamentos,
  listarAparelhos,
  REGIOES,
  testar,
  type Agendamento,
  type Credenciais,
} from "@/lib/tuya";
import { FUSO } from "@/lib/datas";
import { horariosDoEspelho } from "@/lib/tomadas-cron";
import { credenciais } from "./dados";

type Resultado<T = object> = ({ ok: true } & T) | { erro: string };

async function uid(): Promise<string | null> {
  const sb = await createClient();
  const { data } = await sb.auth.getClaims();
  return (data?.claims?.sub as string | undefined) ?? null;
}

/** Salva e testa as chaves do projeto Tuya. Secret vazio = mantém o que já estava. */
export async function salvarConexao(d: { regiao: string; access_id: string; access_secret: string }): Promise<Resultado> {
  if (!REGIOES[d.regiao]) return { erro: "Escolha a região." };
  const id = d.access_id.trim();
  if (!/^[A-Za-z0-9]{10,64}$/.test(id)) return { erro: "Access ID inválido (copie do projeto na Tuya)." };
  const atual = await credenciais();
  const secret = d.access_secret.trim() || atual?.access_secret || "";
  if (!/^[A-Za-z0-9]{16,128}$/.test(secret)) return { erro: "Access Secret inválido (copie do projeto na Tuya)." };
  const dono = await uid();
  if (!dono) return { erro: "Sessão expirada." };
  try {
    await testar({ regiao: d.regiao, access_id: id, access_secret: secret });
  } catch (e) {
    return { erro: `As chaves não funcionaram: ${(e as Error).message}` };
  }
  const sb = await createClient();
  const { error } = await sb
    .from("tuya_conexoes")
    .upsert({ owner_id: dono, regiao: d.regiao, access_id: id, access_secret: secret, testada_em: new Date().toISOString(), updated_at: new Date().toISOString() });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function desconectar(): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb.from("tuya_conexoes").delete().not("owner_id", "is", null);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function aparelhosDaConta(): Promise<Resultado<{ aparelhos: { id: string; nome: string; online: boolean; categoria: string }[] }>> {
  const c = await credenciais();
  if (!c) return { erro: "Conecte a conta Tuya primeiro." };
  try {
    return { ok: true, aparelhos: await listarAparelhos(c) };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

/** Quais interruptores o aparelho tem (régua: uma tomada por interruptor). */
export async function interruptoresDoAparelho(deviceId: string): Promise<Resultado<{ interruptores: { codigo: string; ligado: boolean }[] }>> {
  const c = await credenciais();
  if (!c) return { erro: "Conecte a conta Tuya primeiro." };
  if (!/^[A-Za-z0-9]{6,40}$/.test(deviceId.trim())) return { erro: "ID do aparelho inválido." };
  try {
    return { ok: true, interruptores: await interruptores(c, deviceId.trim()) };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

export async function salvarTomada(d: { id?: string; nome: string; device_id: string; codigo: string; ambiente_id: string | null }): Promise<Resultado> {
  const nome = d.nome.trim().slice(0, 60);
  if (!nome) return { erro: "Dê um nome (ex.: Luz da estufa)." };
  if (!/^[A-Za-z0-9]{6,40}$/.test(d.device_id.trim())) return { erro: "ID do aparelho inválido." };
  const codigo = (d.codigo.trim() || "switch_1").toLowerCase();
  if (!/^[a-z0-9_]{1,30}$/.test(codigo)) return { erro: "Código do interruptor inválido (ex.: switch_1)." };
  const linha = { nome, device_id: d.device_id.trim(), codigo, ambiente_id: d.ambiente_id || null };
  const sb = await createClient();
  const { error } = d.id ? await sb.from("tomadas").update(linha).eq("id", d.id) : await sb.from("tomadas").insert(linha);
  if (error) return { erro: error.code === "23505" ? "Essa tomada já está cadastrada." : error.message };
  refresh();
  return { ok: true };
}

/** Remove a tomada do app (não mexe no aparelho). Devolve os dados para o "Desfazer". */
export async function excluirTomada(id: string): Promise<Resultado<{ antes: { nome: string; device_id: string; codigo: string; ambiente_id: string | null } }>> {
  const sb = await createClient();
  const { data } = await sb.from("tomadas").select("nome, device_id, codigo, ambiente_id").eq("id", id).maybeSingle();
  if (!data) return { erro: "Tomada não encontrada." };
  const { error } = await sb.from("tomadas").delete().eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true, antes: data };
}

/** Liga/desliga de verdade (pela nuvem Tuya) e registra o evento. */
export async function alternar(id: string, ligar: boolean): Promise<Resultado<{ ligada: boolean }>> {
  const alvo = await alvoDa(id);
  if ("erro" in alvo) return alvo;
  try {
    await comandar(alvo.c, alvo.device_id, alvo.codigo, ligar);
  } catch (e) {
    return { erro: (e as Error).message };
  }
  // Não relê o estado na hora: a tomada leva 1–2 s para avisar a nuvem, e a leitura imediata devolvia o estado VELHO
  // (era isso que fazia o botão "desobedecer"). O comando aceito vale; "Atualizar estados" confere depois.
  const sb = await createClient();
  await sb.from("tomada_eventos").insert({ tomada_id: id, ligada: ligar });
  await sb.from("tomadas").update({ ligada: ligar, lida_em: new Date().toISOString() }).eq("id", id);
  refresh();
  return { ok: true, ligada: ligar };
}

async function alvoDa(id: string): Promise<{ c: Credenciais; device_id: string; codigo: string } | { erro: string }> {
  const c = await credenciais();
  if (!c) return { erro: "Conecte a conta Tuya primeiro (lá embaixo)." };
  const sb = await createClient();
  const { data: t } = await sb.from("tomadas").select("device_id, codigo").eq("id", id).maybeSingle();
  if (!t) return { erro: "Tomada não encontrada." };
  return { c, device_id: t.device_id as string, codigo: t.codigo as string };
}

/** Timer e agendamentos de uma saída (lidos na hora, da nuvem da Tuya). */
export async function programacaoDa(
  id: string,
): Promise<Resultado<{ ligada: boolean | null; contagemS: number | null; agendamentos: Agendamento[]; avisoAgendamentos: string | null }>> {
  const alvo = await alvoDa(id);
  if ("erro" in alvo) return alvo;
  try {
    // Agendamentos dependem de um serviço à parte na Tuya ("Device Timer"): se faltar, o timer continua funcionando.
    const [e, ags] = await Promise.all([
      estado(alvo.c, alvo.device_id, alvo.codigo),
      listarAgendamentos(alvo.c, alvo.device_id).then(
        (x) => ({ lista: x, aviso: null as string | null }),
        (err: Error) => ({
          lista: [] as Agendamento[],
          aviso: /not subscribed|28841101|28241101/i.test(err.message)
            ? "Falta ativar o serviço “Device Timer” no projeto da Tuya (Service API › Go to Authorize). O timer acima funciona sem ele."
            : `Agendamentos: ${err.message}`,
        }),
      ),
    ]);
    return {
      ok: true,
      ligada: e.ligada,
      contagemS: e.contagemS,
      agendamentos: ags.lista.filter((a) => a.acoes.some((x) => x.codigo === alvo.codigo)),
      avisoAgendamentos: ags.aviso,
    };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

/** Timer: daqui a `minutos` a saída inverte (0 = cancela). */
export async function definirTimer(id: string, minutos: number): Promise<Resultado> {
  if (!Number.isFinite(minutos) || minutos < 0 || minutos > 1440) return { erro: "Timer de 1 minuto a 24 horas." };
  const alvo = await alvoDa(id);
  if ("erro" in alvo) return alvo;
  try {
    await contagem(alvo.c, alvo.device_id, alvo.codigo, minutos * 60);
    return { ok: true };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

/** Hora atual em São Paulo ("HH:mm") e data de hoje/amanhã ("yyyyMMdd"). */
function agoraSP() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return { hora: `${p.hour === "24" ? "00" : p.hour}:${p.minute}`, data: `${p.year}${p.month}${p.day}` };
}

export async function novoAgendamento(id: string, d: { hora: string; dias: string; ligar: boolean }): Promise<Resultado<{ id: string }>> {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora)) return { erro: "Hora inválida." };
  if (!/^[01]{7}$/.test(d.dias)) return { erro: "Dias inválidos." };
  const alvo = await alvoDa(id);
  if ("erro" in alvo) return alvo;
  let data: string | null = null;
  if (d.dias === "0000000") {
    // Uma vez só: hoje, ou amanhã se a hora já passou.
    const agora = agoraSP();
    if (d.hora > agora.hora) data = agora.data;
    else {
      const amanha = new Date(Date.now() + 86_400_000);
      data = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(amanha).replaceAll("-", "");
    }
  }
  try {
    const novo = await criarAgendamento(alvo.c, alvo.device_id, {
      nome: `${d.ligar ? "Ligar" : "Desligar"} ${d.hora}`,
      hora: d.hora,
      dias: d.dias,
      data,
      codigo: alvo.codigo,
      valor: d.ligar,
    });
    return { ok: true, id: novo };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

/**
 * Ciclo pronto de luz (18/6, 12/12…): liga em `inicio` e desliga `horasLigada` depois, TODO dia.
 * Substitui os agendamentos desta saída; devolve os antigos para o "Desfazer".
 */
export async function aplicarCiclo(
  id: string,
  d: { inicio: string; horasLigada: number },
): Promise<Resultado<{ removidos: Agendamento[]; novos: string[]; liga: string; desliga: string }>> {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.inicio)) return { erro: "Hora inválida." };
  if (!Number.isInteger(d.horasLigada) || d.horasLigada < 1 || d.horasLigada > 23) return { erro: "Horas ligada de 1 a 23." };
  const alvo = await alvoDa(id);
  if ("erro" in alvo) return alvo;
  const [h, m] = d.inicio.split(":").map(Number) as [number, number];
  const desliga = `${String((h + d.horasLigada) % 24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  try {
    const todos = await listarAgendamentos(alvo.c, alvo.device_id);
    const removidos = todos.filter((a) => a.acoes.some((x) => x.codigo === alvo.codigo));
    for (const a of removidos) await apagarAgendamento(alvo.c, alvo.device_id, a.id);
    const novos = [
      await criarAgendamento(alvo.c, alvo.device_id, { nome: `Ligar ${d.inicio}`, hora: d.inicio, dias: "1111111", data: null, codigo: alvo.codigo, valor: true }),
      await criarAgendamento(alvo.c, alvo.device_id, { nome: `Desligar ${desliga}`, hora: desliga, dias: "1111111", data: null, codigo: alvo.codigo, valor: false }),
    ];
    return { ok: true, removidos, novos, liga: d.inicio, desliga };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

/** Desfaz um ciclo: apaga os novos e recria os antigos. */
export async function desfazerCiclo(id: string, novos: string[], removidos: Agendamento[]): Promise<Resultado> {
  const alvo = await alvoDa(id);
  if ("erro" in alvo) return alvo;
  try {
    for (const n of novos) await apagarAgendamento(alvo.c, alvo.device_id, n);
    for (const a of removidos) {
      const acao = a.acoes.find((x) => x.codigo === alvo.codigo);
      if (!acao || typeof acao.valor !== "boolean" || !/^\d{2}:\d{2}$/.test(a.hora) || !/^[01]{7}$/.test(a.dias)) continue;
      const novo = await criarAgendamento(alvo.c, alvo.device_id, { nome: a.nome || a.hora, hora: a.hora, dias: a.dias, data: a.data, codigo: alvo.codigo, valor: acao.valor });
      if (!a.ativo && novo) await ativarAgendamento(alvo.c, alvo.device_id, novo, false);
    }
    return { ok: true };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

/** Para os cartões: horários ativos de liga e desliga de cada tomada (uma leitura por aparelho). */
export async function resumoAgendamentos(): Promise<Resultado<{ porTomada: Record<string, { liga: string[]; desliga: string[] }> }>> {
  const c = await credenciais();
  if (!c) return { erro: "Conecte a conta Tuya primeiro." };
  const sb = await createClient();
  const { data } = await sb.from("tomadas").select("id, device_id, codigo");
  const aparelhos = [...new Set((data ?? []).map((t) => t.device_id as string))];
  const lidos = new Map<string, Agendamento[]>();
  let falhou = false;
  await Promise.all(
    aparelhos.map(async (d) =>
      lidos.set(
        d,
        await listarAgendamentos(c, d).catch(() => {
          falhou = true;
          return [];
        }),
      ),
    ),
  );
  // Espelho no banco: é por ele que o agendador sabe a hora de conferir e mandar o aviso "dá uma olhada no espaço".
  if (!falhou && data) await sb.rpc("tomadas_espelhar", { p_horarios: horariosDoEspelho(data as { id: string; device_id: string; codigo: string }[], lidos) });
  const porTomada: Record<string, { liga: string[]; desliga: string[] }> = {};
  for (const t of data ?? []) {
    const ags = (lidos.get(t.device_id as string) ?? []).filter((a) => a.ativo);
    const horas = (v: boolean) =>
      ags
        .filter((a) => a.acoes.some((x) => x.codigo === t.codigo && x.valor === v))
        .map((a) => a.hora)
        .sort();
    porTomada[t.id as string] = { liga: horas(true), desliga: horas(false) };
  }
  return { ok: true, porTomada };
}

export async function excluirAgendamento(id: string, timerId: string): Promise<Resultado> {
  const alvo = await alvoDa(id);
  if ("erro" in alvo) return alvo;
  try {
    await apagarAgendamento(alvo.c, alvo.device_id, timerId);
    return { ok: true };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

export async function mudarAgendamento(id: string, timerId: string, ativo: boolean): Promise<Resultado> {
  const alvo = await alvoDa(id);
  if ("erro" in alvo) return alvo;
  try {
    await ativarAgendamento(alvo.c, alvo.device_id, timerId, ativo);
    return { ok: true };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

/** Atualiza o estado de todas as tomadas pela nuvem. */
export async function atualizarEstados(): Promise<Resultado<{ falhas: number }>> {
  const c = await credenciais();
  if (!c) return { erro: "Conecte a conta Tuya primeiro." };
  const sb = await createClient();
  const { data } = await sb.from("tomadas").select("id, device_id, codigo");
  let falhas = 0;
  await Promise.all(
    (data ?? []).map(async (t) => {
      try {
        const e = await estado(c, t.device_id, t.codigo);
        await sb.from("tomadas").update({ ligada: e.ligada, potencia_w: e.potenciaW, lida_em: new Date().toISOString() }).eq("id", t.id);
      } catch {
        falhas++;
      }
    }),
  );
  refresh();
  return { ok: true, falhas };
}
