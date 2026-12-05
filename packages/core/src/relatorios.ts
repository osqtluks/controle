import { inicioDaSemana } from "./clientes";
import { diasEntre, somarDias, somarMeses, type DataISO } from "./contas";
import type { Dg } from "./grams";
import type { Cents } from "./money";

// ───────────── período ─────────────
export type Preset = "hoje" | "7d" | "30d" | "mes" | "mes_anterior" | "3m" | "6m" | "12m" | "ano" | "custom";
export type Granularidade = "dia" | "semana" | "mes";

export const ROTULO_PRESET: Record<Exclude<Preset, "custom">, string> = {
  hoje: "Hoje",
  "7d": "7 dias",
  "30d": "30 dias",
  mes: "Este mês",
  mes_anterior: "Mês passado",
  "3m": "3 meses",
  "6m": "6 meses",
  "12m": "12 meses",
  ano: "Este ano",
};

export interface Periodo {
  de: DataISO;
  ate: DataISO;
  /** Período anterior do mesmo tamanho, para comparar. */
  antDe: DataISO;
  antAte: DataISO;
  dias: number;
  gran: Granularidade;
}

const fimDoMes = (d: DataISO) => somarDias(somarMeses(`${d.slice(0, 7)}-01`, 1), -1);

export function periodoDe(preset: Preset, hoje: DataISO, deCustom?: DataISO, ateCustom?: DataISO): Periodo {
  let de = hoje;
  let ate = hoje;
  let antDe: DataISO | null = null;
  let antAte: DataISO | null = null;
  switch (preset) {
    case "7d":
      de = somarDias(hoje, -6);
      break;
    case "30d":
      de = somarDias(hoje, -29);
      break;
    case "mes":
      de = `${hoje.slice(0, 7)}-01`;
      antDe = somarMeses(de, -1);
      antAte = somarMeses(hoje, -1) < fimDoMes(antDe) ? somarMeses(hoje, -1) : fimDoMes(antDe);
      break;
    case "mes_anterior":
      de = somarMeses(`${hoje.slice(0, 7)}-01`, -1);
      ate = fimDoMes(de);
      antDe = somarMeses(de, -1);
      antAte = fimDoMes(antDe);
      break;
    case "3m":
    case "6m":
    case "12m":
      de = somarDias(somarMeses(hoje, -Number(preset.slice(0, -1))), 1);
      break;
    case "ano":
      de = `${hoje.slice(0, 4)}-01-01`;
      antDe = `${Number(hoje.slice(0, 4)) - 1}-01-01`;
      antAte = somarMeses(hoje, -12);
      break;
    case "custom":
      de = deCustom && deCustom <= (ateCustom ?? hoje) ? deCustom : hoje;
      ate = ateCustom ?? hoje;
      break;
  }
  const dias = diasEntre(de, ate) + 1;
  if (!antDe || !antAte) {
    antAte = somarDias(de, -1);
    antDe = somarDias(antAte, -(dias - 1));
  }
  return { de, ate, antDe, antAte, dias, gran: dias <= 31 ? "dia" : dias <= 120 ? "semana" : "mes" };
}

export function chaveDe(d: DataISO, g: Granularidade): string {
  return g === "dia" ? d : g === "semana" ? inicioDaSemana(d) : d.slice(0, 7);
}

/** Todas as chaves do período, em ordem (inclusive as sem venda). */
export function chavesDoPeriodo(p: Pick<Periodo, "de" | "ate" | "gran">): string[] {
  const out: string[] = [];
  for (let d = p.de; d <= p.ate; d = somarDias(d, 1)) {
    const k = chaveDe(d, p.gran);
    if (out.at(-1) !== k) out.push(k);
  }
  return out;
}

// ───────────── vendas ─────────────
export interface ItemRel {
  produtoId: string;
  produto: string;
  dg: Dg;
  /** Total do item já com o desconto geral rateado. */
  totalCents: Cents;
  custoCents: Cents;
}

export interface VendaRel {
  data: DataISO;
  clienteId: string | null;
  /** Total dos produtos (sem frete). */
  totalCents: Cents;
  freteCents: Cents;
  custoCents: Cents;
  descontoCents: Cents;
  brinde: boolean;
  tipo: "normal" | "colaborador" | "pagamento_entrega";
  fiado: boolean;
  itens: ItemRel[];
}

export interface Resumo {
  faturamentoCents: Cents;
  freteCents: Cents;
  custoCents: Cents;
  lucroCents: Cents;
  margemBps: number | null;
  vendas: number;
  ticketMedioCents: Cents;
  gramasDg: Dg;
  clientes: number;
  descontosCents: Cents;
  fiadoCents: Cents;
  brindes: number;
  custoBrindesCents: Cents;
}

/** Brinde fica fora de faturamento e lucro (só conta em "brindes"). */
export function resumir(vs: readonly VendaRel[]): Resumo {
  const reais = vs.filter((v) => !v.brinde);
  const brindes = vs.filter((v) => v.brinde);
  const fat = reais.reduce((s, v) => s + v.totalCents, 0);
  const custo = reais.reduce((s, v) => s + v.custoCents, 0);
  return {
    faturamentoCents: fat,
    freteCents: reais.reduce((s, v) => s + v.freteCents, 0),
    custoCents: custo,
    lucroCents: fat - custo,
    margemBps: fat > 0 ? Math.round(((fat - custo) * 10000) / fat) : null,
    vendas: reais.length,
    ticketMedioCents: reais.length ? Math.round(fat / reais.length) : 0,
    gramasDg: reais.reduce((s, v) => s + v.itens.reduce((x, i) => x + i.dg, 0), 0),
    clientes: new Set(reais.map((v) => v.clienteId).filter(Boolean)).size,
    descontosCents: reais.reduce((s, v) => s + v.descontoCents, 0),
    fiadoCents: reais.filter((v) => v.fiado).reduce((s, v) => s + v.totalCents + v.freteCents, 0),
    brindes: brindes.length,
    custoBrindesCents: brindes.reduce((s, v) => s + v.custoCents, 0),
  };
}

/** Variação em pontos-base (+1250 = +12,5%). null quando não dá para comparar. */
export function variacaoBps(atual: number, anterior: number): number | null {
  if (!anterior) return null;
  return Math.round(((atual - anterior) * 10000) / Math.abs(anterior));
}

export interface PontoSerie {
  chave: string;
  faturamentoCents: Cents;
  lucroCents: Cents;
  vendas: number;
}

export function serie(vs: readonly VendaRel[], p: Pick<Periodo, "de" | "ate" | "gran">): PontoSerie[] {
  const m = new Map(chavesDoPeriodo(p).map((k) => [k, { chave: k, faturamentoCents: 0, lucroCents: 0, vendas: 0 }]));
  for (const v of vs) {
    if (v.brinde) continue;
    const x = m.get(chaveDe(v.data, p.gran));
    if (!x) continue;
    x.faturamentoCents += v.totalCents;
    x.lucroCents += v.totalCents - v.custoCents;
    x.vendas++;
  }
  return [...m.values()];
}

/** Segunda (0) a domingo (6). */
export function porDiaDaSemana(vs: readonly VendaRel[]): { vendas: number; faturamentoCents: Cents }[] {
  const out = Array.from({ length: 7 }, () => ({ vendas: 0, faturamentoCents: 0 }));
  for (const v of vs) {
    if (v.brinde) continue;
    const i = (new Date(`${v.data}T12:00:00Z`).getUTCDay() + 6) % 7;
    out[i]!.vendas++;
    out[i]!.faturamentoCents += v.totalCents;
  }
  return out;
}

export interface LinhaProduto {
  produtoId: string;
  nome: string;
  faturamentoCents: Cents;
  lucroCents: Cents;
  dg: Dg;
  vendas: number;
  margemBps: number | null;
}

export function rankingProdutos(vs: readonly VendaRel[]): LinhaProduto[] {
  const m = new Map<string, LinhaProduto & { _v: Set<number> }>();
  vs.forEach((v, k) => {
    if (v.brinde) return;
    for (const i of v.itens) {
      const x = m.get(i.produtoId) ?? { produtoId: i.produtoId, nome: i.produto, faturamentoCents: 0, lucroCents: 0, dg: 0, vendas: 0, margemBps: null, _v: new Set() };
      x.faturamentoCents += i.totalCents;
      x.lucroCents += i.totalCents - i.custoCents;
      x.dg += i.dg;
      x._v.add(k);
      m.set(i.produtoId, x);
    }
  });
  return [...m.values()]
    .map(({ _v, ...x }) => ({ ...x, vendas: _v.size, margemBps: x.faturamentoCents > 0 ? Math.round((x.lucroCents * 10000) / x.faturamentoCents) : null }))
    .sort((a, b) => b.faturamentoCents - a.faturamentoCents);
}

export interface LinhaCliente {
  clienteId: string;
  faturamentoCents: Cents;
  lucroCents: Cents;
  dg: Dg;
  compras: number;
  ultima: DataISO;
}

export function rankingClientes(vs: readonly VendaRel[]): LinhaCliente[] {
  const m = new Map<string, LinhaCliente>();
  for (const v of vs) {
    if (v.brinde || !v.clienteId || v.tipo === "pagamento_entrega") continue;
    const x = m.get(v.clienteId) ?? { clienteId: v.clienteId, faturamentoCents: 0, lucroCents: 0, dg: 0, compras: 0, ultima: v.data };
    x.faturamentoCents += v.totalCents;
    x.lucroCents += v.totalCents - v.custoCents;
    x.dg += v.itens.reduce((s, i) => s + i.dg, 0);
    x.compras++;
    if (v.data > x.ultima) x.ultima = v.data;
    m.set(v.clienteId, x);
  }
  return [...m.values()].sort((a, b) => b.faturamentoCents - a.faturamentoCents);
}

// ───────────── previsão ─────────────
export interface ProjecaoMes {
  feitoCents: Cents;
  mediaDiaCents: Cents;
  diasRestantes: number;
  projetadoCents: Cents;
}

/**
 * Quanto o mês deve fechar: o que já entrou + média diária dos últimos 28 dias × dias que faltam.
 * `diario` = faturamento por dia (só datas com venda).
 */
export function projecaoMes(diario: ReadonlyMap<DataISO, Cents>, hoje: DataISO, janela = 28): ProjecaoMes {
  const ini = `${hoje.slice(0, 7)}-01`;
  let feito = 0;
  let janelaSoma = 0;
  const desde = somarDias(hoje, -(janela - 1));
  for (const [d, c] of diario) {
    if (d >= ini && d <= hoje) feito += c;
    if (d >= desde && d <= hoje) janelaSoma += c;
  }
  const media = Math.round(janelaSoma / janela);
  const restantes = diasEntre(hoje, fimDoMes(hoje));
  return { feitoCents: feito, mediaDiaCents: media, diasRestantes: restantes, projetadoCents: feito + media * restantes };
}

/** Em quantos dias o estoque acaba no ritmo de venda da janela. null = sem venda na janela. */
export function diasAteAcabar(estoqueDg: Dg, vendidoNaJanelaDg: Dg, janelaDias: number): number | null {
  if (estoqueDg <= 0) return 0;
  if (vendidoNaJanelaDg <= 0) return null;
  return Math.floor(estoqueDg / (vendidoNaJanelaDg / janelaDias));
}

// ───────────── idade das dívidas ─────────────
export type FaixaIdade = "a_vencer" | "hoje" | "1_7" | "8_30" | "31_60" | "60_mais";

export const ROTULO_IDADE: Record<FaixaIdade, string> = {
  a_vencer: "A vencer",
  hoje: "Vence hoje",
  "1_7": "1–7 dias",
  "8_30": "8–30 dias",
  "31_60": "31–60 dias",
  "60_mais": "60+ dias",
};

export function faixaIdade(vencimento: DataISO | null, hoje: DataISO): FaixaIdade {
  if (!vencimento || vencimento > hoje) return "a_vencer";
  const d = diasEntre(vencimento, hoje);
  return d === 0 ? "hoje" : d <= 7 ? "1_7" : d <= 30 ? "8_30" : d <= 60 ? "31_60" : "60_mais";
}

export function idadeDasDividas(
  parcelas: readonly { restanteCents: Cents; vencimento: DataISO | null }[],
  hoje: DataISO,
): { faixa: FaixaIdade; cents: Cents; n: number }[] {
  const ordem: FaixaIdade[] = ["a_vencer", "hoje", "1_7", "8_30", "31_60", "60_mais"];
  const m = new Map(ordem.map((f) => [f, { faixa: f, cents: 0, n: 0 }]));
  for (const p of parcelas) {
    if (p.restanteCents <= 0) continue;
    const x = m.get(faixaIdade(p.vencimento, hoje))!;
    x.cents += p.restanteCents;
    x.n++;
  }
  return [...m.values()];
}

// ───────────── resumo do Painel ─────────────
export interface VendaDoDia {
  dia: DataISO;
  totalCents: Cents;
  custoCents: Cents;
}
export interface BlocoResumo {
  faturamentoCents: Cents;
  lucroCents: Cents;
  vendas: number;
}
export interface ResumoPainel {
  hoje: BlocoResumo;
  ontem: BlocoResumo;
  semana: BlocoResumo;
  semanaAnterior: BlocoResumo;
  mes: BlocoResumo;
  /** Mês passado do dia 1 até o mesmo dia de hoje (comparação justa com o mês em andamento). */
  mesAnteriorAteHoje: BlocoResumo;
  projecao: ProjecaoMes;
}

/** Hoje, 7 dias e mês (cada um com o período anterior equivalente) + projeção do mês. Sem brinde/canceladas: quem chama filtra. */
export function resumoPainel(vendas: readonly VendaDoDia[], hoje: DataISO): ResumoPainel {
  const bloco = (de: DataISO, ate: DataISO): BlocoResumo => {
    const b = { faturamentoCents: 0, lucroCents: 0, vendas: 0 };
    for (const v of vendas)
      if (v.dia >= de && v.dia <= ate) {
        b.faturamentoCents += v.totalCents;
        b.lucroCents += v.totalCents - v.custoCents;
        b.vendas++;
      }
    return b;
  };
  const ini = `${hoje.slice(0, 7)}-01`;
  const iniAnt = somarMeses(ini, -1);
  const mesmoDiaAnt = somarMeses(hoje, -1);
  const diario = new Map<DataISO, Cents>();
  for (const v of vendas) diario.set(v.dia, (diario.get(v.dia) ?? 0) + v.totalCents);
  return {
    hoje: bloco(hoje, hoje),
    ontem: bloco(somarDias(hoje, -1), somarDias(hoje, -1)),
    semana: bloco(somarDias(hoje, -6), hoje),
    semanaAnterior: bloco(somarDias(hoje, -13), somarDias(hoje, -7)),
    mes: bloco(ini, hoje),
    mesAnteriorAteHoje: bloco(iniAnt, mesmoDiaAnt < fimDoMes(iniAnt) ? mesmoDiaAnt : fimDoMes(iniAnt)),
    projecao: projecaoMes(diario, hoje),
  };
}
