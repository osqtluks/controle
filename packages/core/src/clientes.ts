import { diasEntre, somarDias, type DataISO } from "./contas";
import { formatBps } from "./cost";
import { formatGrams, type Dg } from "./grams";
import type { Cents } from "./money";

/**
 * Regras de clientes: perfil, conquistas, brinde da 4ª compra do mês,
 * ranking de indicações e bônus. Tudo derivado das vendas (nada guardado à parte),
 * então cancelar/reativar uma venda já corrige tudo sozinho.
 */

// ───────────── parâmetros (depois vão para Ajustes) ─────────────
/** A compra de número N no mês dá brinde. */
export const BRINDE_NA_COMPRA_DO_MES = 4;
/** Indicado "ativo" = comprou nos últimos N dias. */
export const DIAS_INDICADO_ATIVO = 30;
/** Bônus pela posição no ranking (top 1, 2, 3), em pontos-base. */
export const BONUS_POSICAO_BPS = [500, 400, 300];
/** Bônus por semanas seguidas no top 3 dentro do mês (1ª, 2ª, 3ª, 4ª+), em pontos-base. */
export const BONUS_SEMANA_BPS = [500, 700, 900, 1200];

export interface ItemCompra {
  produto: string;
  dg: Dg;
}

/** Uma venda (não cancelada) do cliente. `data` é o dia em Brasília; `em` ordena dentro do dia. */
export interface CompraCliente {
  id: string;
  data: DataISO;
  em: string;
  totalCents: Cents;
  brinde: boolean;
  itens: ItemCompra[];
}

const ordenarCompras = (cs: readonly CompraCliente[]) => [...cs].sort((a, b) => (a.em < b.em ? -1 : a.em > b.em ? 1 : 0));
const mesDe = (d: DataISO) => d.slice(0, 7);

/** Segunda-feira da semana de `d`. */
export function inicioDaSemana(d: DataISO): DataISO {
  const [a, m, dia] = d.split("-").map(Number);
  const dow = new Date(Date.UTC(a!, m! - 1, dia!)).getUTCDay(); // 0 = domingo
  return somarDias(d, -((dow + 6) % 7));
}

/** Semana do mês: dias 1–7 = 1, 8–14 = 2, 15–21 = 3, 22 em diante = 4. */
export function semanaDoMes(d: DataISO): number {
  return Math.min(4, Math.floor((Number(d.slice(8, 10)) - 1) / 7) + 1);
}

// ───────────── perfil ─────────────
export type StatusCliente = "sem_compras" | "novo" | "ativo" | "esfriando" | "parado";

export interface PerfilCliente {
  compras: number;
  gastoCents: Cents;
  ticketMedioCents: Cents;
  gramasDg: Dg;
  primeira: DataISO | null;
  ultima: DataISO | null;
  diasSemComprar: number | null;
  /** Média de dias entre compras (precisa de 2+ compras). */
  intervaloMedio: number | null;
  /** Quando deve voltar, pelo intervalo médio. */
  previsaoProxima: DataISO | null;
  comprasNoMes: number;
  comprasNaSemana: number;
  brindes: number;
  favorito: { produto: string; dg: Dg } | null;
  status: StatusCliente;
}

/**
 * Regras de venda configuráveis (Ajustes › Regras de venda). Os valores padrão são os de sempre;
 * toda função que usa uma regra recebe `r` opcional, para continuar pura e testável.
 */
export interface RegrasVenda {
  /** Brinde na N-ésima compra do mês (0 = sem brinde). */
  brindeNaCompra: number;
  /** Bônus de indicação por posição no top 3 (bps), ex.: [500, 400, 300]. */
  bonusPosicaoBps: number[];
  /** Bônus por semanas seguidas no top 3 (bps), ex.: [500, 700, 900, 1200]. */
  bonusSemanaBps: number[];
  /** Indicado conta como "ativo" se comprou nos últimos N dias. */
  diasIndicadoAtivo: number;
  /** Margens padrão sobre o custo (quando a pessoa não tem a dela). */
  margemColaboradorBps: number;
  margemEntregadorBps: number;
}

export const REGRAS_PADRAO: RegrasVenda = {
  brindeNaCompra: BRINDE_NA_COMPRA_DO_MES,
  bonusPosicaoBps: BONUS_POSICAO_BPS,
  bonusSemanaBps: BONUS_SEMANA_BPS,
  diasIndicadoAtivo: DIAS_INDICADO_ATIVO,
  margemColaboradorBps: 500,
  margemEntregadorBps: 1000,
};

/** Junta o que veio do banco com o padrão, descartando valores fora do razoável. */
export function regrasCom(p: Partial<RegrasVenda> | null | undefined): RegrasVenda {
  const r = { ...REGRAS_PADRAO };
  if (!p) return r;
  const int = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);
  const lista = (v: unknown, n: number) =>
    Array.isArray(v) && v.length === n && v.every((x) => int(x, 0, 10000) !== null) ? (v as number[]) : null;
  r.brindeNaCompra = int(p.brindeNaCompra, 0, 31) ?? r.brindeNaCompra;
  r.bonusPosicaoBps = lista(p.bonusPosicaoBps, 3) ?? r.bonusPosicaoBps;
  r.bonusSemanaBps = lista(p.bonusSemanaBps, 4) ?? r.bonusSemanaBps;
  r.diasIndicadoAtivo = int(p.diasIndicadoAtivo, 1, 365) ?? r.diasIndicadoAtivo;
  r.margemColaboradorBps = int(p.margemColaboradorBps, 0, 10000) ?? r.margemColaboradorBps;
  r.margemEntregadorBps = int(p.margemEntregadorBps, 0, 10000) ?? r.margemEntregadorBps;
  return r;
}

export const ROTULO_STATUS: Record<StatusCliente, string> = {
  sem_compras: "Sem compras",
  novo: "Novo",
  ativo: "Ativo",
  esfriando: "Esfriando",
  parado: "Parado",
};

export function perfilCliente(todas: readonly CompraCliente[], hoje: DataISO): PerfilCliente {
  const cs = ordenarCompras(todas);
  const compras = cs.filter((c) => !c.brinde);
  const gasto = compras.reduce((s, c) => s + c.totalCents, 0);
  const gramas = compras.reduce((s, c) => s + c.itens.reduce((x, i) => x + i.dg, 0), 0);
  const primeira = compras[0]?.data ?? null;
  const ultima = compras.at(-1)?.data ?? null;
  const dias = ultima ? diasEntre(ultima, hoje) : null;
  const intervalo =
    compras.length >= 2 && primeira && ultima ? Math.round(diasEntre(primeira, ultima) / (compras.length - 1)) : null;

  const porProduto = new Map<string, Dg>();
  for (const c of compras) for (const i of c.itens) porProduto.set(i.produto, (porProduto.get(i.produto) ?? 0) + i.dg);
  let favorito: PerfilCliente["favorito"] = null;
  for (const [produto, dg] of porProduto) if (!favorito || dg > favorito.dg) favorito = { produto, dg };

  const semana = inicioDaSemana(hoje);
  let status: StatusCliente = "sem_compras";
  if (dias !== null) status = compras.length === 1 && dias <= 30 ? "novo" : dias <= 30 ? "ativo" : dias <= 60 ? "esfriando" : "parado";

  return {
    compras: compras.length,
    gastoCents: gasto,
    ticketMedioCents: compras.length ? Math.round(gasto / compras.length) : 0,
    gramasDg: gramas,
    primeira,
    ultima,
    diasSemComprar: dias,
    intervaloMedio: intervalo,
    previsaoProxima: intervalo !== null && ultima ? somarDias(ultima, Math.max(1, intervalo)) : null,
    comprasNoMes: compras.filter((c) => mesDe(c.data) === mesDe(hoje)).length,
    comprasNaSemana: compras.filter((c) => c.data >= semana && c.data <= hoje).length,
    brindes: cs.filter((c) => c.brinde).length,
    favorito,
    status,
  };
}

// ───────────── brinde da 4ª compra ─────────────
export interface BrindeDoMes {
  comprasNoMes: number;
  /** Já chegou na compra que dá brinde neste mês. */
  ganhou: boolean;
  /** Já recebeu um brinde neste mês. */
  entregue: boolean;
  faltam: number;
  /** Em qual compra do mês sai o brinde (0 = sem brinde). */
  alvo: number;
}

export function brindeDoMes(todas: readonly CompraCliente[], hoje: DataISO, r: RegrasVenda = REGRAS_PADRAO): BrindeDoMes {
  const doMes = todas.filter((c) => mesDe(c.data) === mesDe(hoje));
  const n = doMes.filter((c) => !c.brinde).length;
  const alvo = r.brindeNaCompra;
  return {
    comprasNoMes: n,
    ganhou: alvo > 0 && n >= alvo,
    entregue: doMes.some((c) => c.brinde),
    faltam: alvo > 0 ? Math.max(0, alvo - n) : 0,
    alvo,
  };
}

// ───────────── conquistas ─────────────
export type TipoConquista = "primeira" | "marco" | "semana" | "mes" | "premio" | "brinde" | "indicacao" | "retorno";

export interface Conquista {
  data: DataISO;
  em: string;
  tipo: TipoConquista;
  texto: string;
}

const MARCOS = [5, 10, 20, 30, 50, 75, 100, 150, 200];
const DIAS_RETORNO = 30;

export function conquistas(
  todas: readonly CompraCliente[],
  indicou: readonly { nome: string; data: DataISO }[] = [],
  r: RegrasVenda = REGRAS_PADRAO,
): Conquista[] {
  const out: Conquista[] = [];
  const porSemana = new Map<string, number>();
  const porMes = new Map<string, number>();
  let total = 0;
  let anterior: DataISO | null = null;

  for (const c of ordenarCompras(todas)) {
    if (c.brinde) {
      const oq = c.itens.map((i) => `${i.produto} ${formatGrams(i.dg)}`).join(", ");
      out.push({ data: c.data, em: c.em, tipo: "brinde", texto: `Recebeu brinde: ${oq}` });
      continue;
    }
    total++;
    const s = inicioDaSemana(c.data);
    const m = mesDe(c.data);
    const ns = (porSemana.get(s) ?? 0) + 1;
    const nm = (porMes.get(m) ?? 0) + 1;
    porSemana.set(s, ns);
    porMes.set(m, nm);
    const add = (tipo: TipoConquista, texto: string) => out.push({ data: c.data, em: c.em, tipo, texto });

    if (total === 1) add("primeira", "Primeira compra");
    else if (anterior && diasEntre(anterior, c.data) >= DIAS_RETORNO)
      add("retorno", `Voltou a comprar depois de ${diasEntre(anterior, c.data)} dias`);
    if (MARCOS.includes(total)) add("marco", `${total}ª compra no total`);
    if (ns >= 2) add("semana", `${ns}ª compra na semana`);
    if (nm >= 3) add("mes", `${nm}ª compra no mês`);
    if (r.brindeNaCompra > 0 && nm === r.brindeNaCompra) add("premio", `Ganhou direito a brinde (${nm}ª compra do mês)`);
    anterior = c.data;
  }
  for (const i of indicou) out.push({ data: i.data, em: `${i.data}T12:00:00`, tipo: "indicacao", texto: `Indicou ${i.nome}` });

  return out.sort((a, b) => (a.em < b.em ? 1 : a.em > b.em ? -1 : 0));
}

// ───────────── indicações ─────────────
export interface PessoaIndicacao {
  id: string;
  nome: string;
  indicadoPor: string | null;
}

/** Só a data de cada venda (não cancelada, sem brinde) por cliente. */
export interface VendaResumo {
  clienteId: string;
  data: DataISO;
}

export interface Indicado {
  id: string;
  nome: string;
  ultimaCompra: DataISO | null;
  ativo: boolean;
}

export interface LinhaRanking {
  id: string;
  nome: string;
  indicados: Indicado[];
  ativos: number;
  /** 1, 2, 3… só para quem tem pelo menos 1 indicado ativo. */
  posicao: number | null;
}

function ultimasCompras(vendas: readonly VendaResumo[], dia: DataISO): Map<string, DataISO> {
  const m = new Map<string, DataISO>();
  for (const v of vendas) if (v.data <= dia && (m.get(v.clienteId) ?? "") < v.data) m.set(v.clienteId, v.data);
  return m;
}

/** Ranking de quem mais indicou clientes que continuam comprando (ativos no dia). */
export function rankingIndicacoes(
  pessoas: readonly PessoaIndicacao[],
  vendas: readonly VendaResumo[],
  dia: DataISO,
  r: RegrasVenda = REGRAS_PADRAO,
): LinhaRanking[] {
  const ultima = ultimasCompras(vendas, dia);
  const porId = new Map(pessoas.map((p) => [p.id, p]));
  const linhas = new Map<string, LinhaRanking>();
  for (const p of pessoas) {
    if (!p.indicadoPor || !porId.has(p.indicadoPor)) continue;
    const ref = porId.get(p.indicadoPor)!;
    const l = linhas.get(ref.id) ?? { id: ref.id, nome: ref.nome, indicados: [], ativos: 0, posicao: null };
    const u = ultima.get(p.id) ?? null;
    const ativo = u !== null && diasEntre(u, dia) < r.diasIndicadoAtivo;
    l.indicados.push({ id: p.id, nome: p.nome, ultimaCompra: u, ativo });
    if (ativo) l.ativos++;
    linhas.set(ref.id, l);
  }
  const ord = [...linhas.values()].sort(
    (a, b) => b.ativos - a.ativos || b.indicados.length - a.indicados.length || a.nome.localeCompare(b.nome, "pt-BR"),
  );
  let pos = 0;
  for (const l of ord) if (l.ativos > 0) l.posicao = ++pos;
  return ord;
}

export interface BonusIndicacao {
  posicao: number | null;
  /** Semanas seguidas no top 3 dentro deste mês (contando a atual). */
  semanasSeguidas: number;
  posicaoBps: number;
  semanaBps: number;
  totalBps: number;
}

const SEM_BONUS = (posicao: number | null): BonusIndicacao => ({ posicao, semanasSeguidas: 0, posicaoBps: 0, semanaBps: 0, totalBps: 0 });

/**
 * Bônus de quem indica: só vale no top 3. Soma o da posição (5/4/3%) com o das semanas
 * seguidas no top 3 dentro do mês (5 → 7 → 9 → 12%). Saiu do top 3, zera a sequência.
 * Semanas anteriores são conferidas no último dia de cada uma (7, 14, 21).
 */
export function bonusIndicacao(
  id: string,
  pessoas: readonly PessoaIndicacao[],
  vendas: readonly VendaResumo[],
  hoje: DataISO,
  r: RegrasVenda = REGRAS_PADRAO,
): BonusIndicacao {
  const posicaoEm = (dia: DataISO) => rankingIndicacoes(pessoas, vendas, dia, r).find((l) => l.id === id)?.posicao ?? null;
  const posicao = posicaoEm(hoje);
  if (posicao === null || posicao > 3) return SEM_BONUS(posicao);

  let seguidas = 1;
  for (let s = semanaDoMes(hoje) - 1; s >= 1; s--) {
    const p = posicaoEm(`${hoje.slice(0, 8)}${String(s * 7).padStart(2, "0")}`);
    if (p === null || p > 3) break;
    seguidas++;
  }
  const posicaoBps = r.bonusPosicaoBps[posicao - 1] ?? 0;
  const semanaBps = r.bonusSemanaBps[Math.min(seguidas, r.bonusSemanaBps.length) - 1] ?? 0;
  return { posicao, semanasSeguidas: seguidas, posicaoBps, semanaBps, totalBps: posicaoBps + semanaBps };
}

export function descreverBonus(b: BonusIndicacao): string {
  if (!b.totalBps) return "";
  const sem = b.semanasSeguidas === 1 ? "1ª semana no top 3" : `${b.semanasSeguidas} semanas seguidas no top 3`;
  return `Top ${b.posicao} (+${formatBps(b.posicaoBps)}) · ${sem} (+${formatBps(b.semanaBps)})`;
}

// ───────────── mensagens depois da venda ─────────────
export interface Mensagem {
  para: string;
  telefone: string | null;
  titulo: string;
  texto: string;
}

const ordinal = (n: number) => `${n}ª`;
const primeiroNome = (n: string) => n.trim().split(/\s+/)[0] ?? n;

/**
 * Cruza o que se sabe do cliente depois de uma venda e monta mensagens prontas para copiar.
 * `compras` = todas as compras do cliente já incluindo esta venda.
 */
export function mensagensPosVenda(i: {
  cliente: { nome: string; telefone: string | null };
  compras: readonly CompraCliente[];
  vendaId: string;
  hoje: DataISO;
  bonusCliente: BonusIndicacao;
  indicador: { nome: string; telefone: string | null; bonus: BonusIndicacao } | null;
  regras?: RegrasVenda;
}): Mensagem[] {
  const alvo = (i.regras ?? REGRAS_PADRAO).brindeNaCompra;
  const nome = primeiroNome(i.cliente.nome);
  const venda = i.compras.find((c) => c.id === i.vendaId);
  if (!venda || venda.brinde) return [];
  const doMes = ordenarCompras(i.compras.filter((c) => !c.brinde && mesDe(c.data) === mesDe(venda.data)));
  const n = doMes.findIndex((c) => c.id === i.vendaId) + 1;
  const perfil = perfilCliente(i.compras, i.hoje);
  const out: Mensagem[] = [];

  const partes = [`Oi, ${nome}! Obrigado pela compra 🙌`];
  if (alvo > 0 && n === alvo)
    partes.push(`Essa foi sua ${ordinal(n)} compra este mês e você ganhou um BRINDE 🎁 Vou separar pra você!`);
  else if (alvo > 0 && n > 0 && n < alvo)
    partes.push(
      `Essa foi sua ${ordinal(n)} compra este mês. ${alvo - n === 1 ? "Na próxima" : `Faltam ${alvo - n}`} pra ganhar um brinde 🎁`,
    );
  else if (alvo > 0 && n > alvo) partes.push(`Já são ${n} compras este mês, valeu demais pela parceria!`);
  if (perfil.compras === 1) partes.push("Seja bem-vindo(a)! 🤝");
  if (i.bonusCliente.totalBps)
    partes.push(
      `Você está em ${i.bonusCliente.posicao}º lugar no ranking de indicações: seu desconto agora é de ${formatBps(i.bonusCliente.totalBps)} 🔥`,
    );
  out.push({ para: i.cliente.nome, telefone: i.cliente.telefone, titulo: `Para ${i.cliente.nome}`, texto: partes.join("\n") });

  if (i.indicador) {
    const ind = primeiroNome(i.indicador.nome);
    const b = i.indicador.bonus;
    const extra = b.totalBps
      ? ` Você está em ${b.posicao}º lugar no ranking e seu desconto é de ${formatBps(b.totalBps)} 🔥`
      : b.posicao
        ? ` Você está em ${b.posicao}º lugar no ranking de indicações — chegando no top 3 você ganha desconto!`
        : "";
    out.push({
      para: i.indicador.nome,
      telefone: i.indicador.telefone,
      titulo: `Para ${i.indicador.nome} (indicou ${nome})`,
      texto: `Oi, ${ind}! ${nome}, que você indicou, fez mais um pedido. Obrigado pela indicação! 🙌${extra}`,
    });
  }
  return out;
}

// ───────────── ranking por período ─────────────
export type PeriodoRanking = "sempre" | "mes" | "bimestre" | "trimestre" | "semestre" | "ano";

export const ROTULO_PERIODO_RANKING: Record<PeriodoRanking, string> = {
  sempre: "Desde sempre",
  mes: "Este mês",
  bimestre: "Este bimestre",
  trimestre: "Este trimestre",
  semestre: "Este semestre",
  ano: "Este ano",
};

/** Primeiro dia do período do calendário que contém `hoje` (bimestre = jan–fev, mar–abr…). null = desde sempre. */
export function inicioDoPeriodo(hoje: DataISO, p: PeriodoRanking): DataISO | null {
  if (p === "sempre") return null;
  const meses = { mes: 1, bimestre: 2, trimestre: 3, semestre: 6, ano: 12 }[p];
  const m = Number(hoje.slice(5, 7)) - 1;
  const ini = Math.floor(m / meses) * meses + 1;
  return `${hoje.slice(0, 4)}-${String(ini).padStart(2, "0")}-01`;
}

export interface NoPeriodo {
  compras: number;
  gastoCents: Cents;
  gramasDg: Dg;
}

/** Compras (sem brinde) do cliente a partir de `de` (null = todas). */
export function comprasNoPeriodo(cs: readonly CompraCliente[], de: DataISO | null): NoPeriodo {
  const r = { compras: 0, gastoCents: 0, gramasDg: 0 };
  for (const c of cs) {
    if (c.brinde || (de && c.data < de)) continue;
    r.compras++;
    r.gastoCents += c.totalCents;
    r.gramasDg += c.itens.reduce((s, i) => s + i.dg, 0);
  }
  return r;
}
