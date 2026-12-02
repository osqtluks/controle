/**
 * Promoções automáticas (no estilo dos descontos do Shopify, adaptado para venda por grama).
 *
 * Classes (como o Shopify): "produtos" (desconto nos itens), "pedido" (desconto no total) e "frete".
 * Cada promoção diz com quais classes ela COMBINA. Entre as que não combinam, o motor escolhe o
 * conjunto que dá MAIS desconto ao cliente (respeitando a prioridade, quando houver).
 *
 * Regras que não se quebram (CLAUDE.md): dinheiro em centavos, peso em decigramas, desconto nunca vira
 * acréscimo (nenhum item fica abaixo de 0 nem acima do preço), item com desconto manual não recebe
 * promoção de produto (o manual manda), brinde fica de fora.
 */
import type { Cents } from "./money";
import { DG_POR_GRAMA, formatGrams, type Dg } from "./grams";
import type { DataISO } from "./contas";
import { ratear } from "./venda";

export type ClassePromo = "produtos" | "pedido" | "frete";

export type ValorPromo =
  | { tipo: "percent"; bps: number }
  /** Valor fixo: nos "produtos" é por item que entra; no "pedido" é uma vez, dividido entre os itens. */
  | { tipo: "fixo"; cents: Cents }
  /** Novo preço por grama (só na classe "produtos"; nunca aumenta o preço). */
  | { tipo: "porGrama"; centsPorGrama: Cents }
  /** A cada `compraDg` levados, `ganhaDg` com `bps` de desconto (10000 = grátis). Por item. */
  | { tipo: "leveGanhe"; compraDg: Dg; ganhaDg: Dg; bps: number }
  | { tipo: "freteGratis" };

export type AlvoPromo = { tipo: "todos" } | { tipo: "produtos"; ids: string[] } | { tipo: "categorias"; nomes: string[] };

export type MinimoPromo = { tipo: "nenhum" } | { tipo: "gramas"; dg: Dg } | { tipo: "valor"; cents: Cents };

export type ClientesPromo =
  | { tipo: "todos" }
  | { tipo: "pessoas"; ids: string[] }
  /** Primeira compra. */
  | { tipo: "novos" }
  /** Quem não compra há pelo menos `dias`. */
  | { tipo: "sumidos"; dias: number }
  /** Esta é a N-ésima compra do cliente no mês. */
  | { tipo: "nCompraMes"; n: number }
  | { tipo: "marcacao"; flag: "colaborador" | "entregador" };

export interface Promocao {
  id: string;
  nome: string;
  ativa: boolean;
  classe: ClassePromo;
  valor: ValorPromo;
  alvo: AlvoPromo;
  minimo: MinimoPromo;
  clientes: ClientesPromo;
  /** Vigência (inclusive). */
  inicio: DataISO | null;
  fim: DataISO | null;
  /** 0 = domingo … 6 = sábado; vazio = todos os dias. */
  dias: number[];
  /** "HH:MM" (horário de São Paulo); se `horaAte` < `horaDe`, atravessa a meia-noite. */
  horaDe: string | null;
  horaAte: string | null;
  limiteTotal: number | null;
  limitePorCliente: number | null;
  combina: Record<ClassePromo, boolean>;
  /** Menor = mais importante; empate decide pelo maior desconto. */
  prioridade: number;
}

export interface ItemPromo {
  chave: string;
  produtoId: string;
  categoria: string | null;
  dg: Dg;
  /** Preço da linha já com desconto manual (o que o cliente pagaria sem promoção). */
  totalCents: Cents;
  /** Item com desconto digitado à mão não recebe promoção de produto. */
  descontoManual: boolean;
}

export interface ContextoPromo {
  dia: DataISO;
  /** 0 = domingo … 6 = sábado */
  diaSemana: number;
  hora: string; // "HH:MM"
  cliente: {
    id: string;
    comprasAntes: number;
    diasSemComprar: number | null;
    /** Compras no mês ANTES desta (esta será a comprasNoMes + 1). */
    comprasNoMes: number;
    flags: string[];
  } | null;
  /** Usos já feitos (vendas não canceladas) por promoção. */
  usos: Record<string, { total: number; doCliente: number }>;
  freteCents: Cents;
  /** Brinde não leva promoção. */
  brinde?: boolean;
}

export interface PromoAplicada {
  id: string;
  nome: string;
  classe: ClassePromo;
  descontoCents: Cents;
  /** Quanto saiu de cada item (por chave). Frete grátis não entra aqui. */
  porItem: Record<string, Cents>;
  freteGratis: boolean;
}

export interface ResultadoPromo {
  aplicadas: PromoAplicada[];
  /** Desconto total nos itens (somado por chave). */
  porItem: Record<string, Cents>;
  descontoItensCents: Cents;
  freteGratis: boolean;
  /** Promoções que quase valeram e por quê (para mostrar "falta 2 g para ganhar..."). */
  quase: { id: string; nome: string; motivo: string }[];
}

const minutos = (h: string) => {
  const [a, b] = h.split(":").map(Number);
  return (a ?? 0) * 60 + (b ?? 0);
};

function noAlvo(p: Promocao, i: ItemPromo): boolean {
  if (p.alvo.tipo === "todos") return true;
  if (p.alvo.tipo === "produtos") return p.alvo.ids.includes(i.produtoId);
  return !!i.categoria && p.alvo.nomes.map((n) => n.toLowerCase()).includes(i.categoria.toLowerCase());
}

/** Por que a promoção NÃO vale agora (null = vale, quanto à agenda/cliente/limites). */
export function motivoInelegivel(p: Promocao, ctx: ContextoPromo): string | null {
  if (!p.ativa) return "desativada";
  if (ctx.brinde) return "brinde não leva promoção";
  if (p.inicio && ctx.dia < p.inicio) return "ainda não começou";
  if (p.fim && ctx.dia > p.fim) return "já terminou";
  if (p.dias.length && !p.dias.includes(ctx.diaSemana)) return "não vale hoje";
  if (p.horaDe && p.horaAte) {
    const h = minutos(ctx.hora);
    const de = minutos(p.horaDe);
    const ate = minutos(p.horaAte);
    const dentro = de <= ate ? h >= de && h <= ate : h >= de || h <= ate;
    if (!dentro) return `só das ${p.horaDe} às ${p.horaAte}`;
  }
  const c = ctx.cliente;
  switch (p.clientes.tipo) {
    case "todos":
      break;
    case "pessoas":
      if (!c || !p.clientes.ids.includes(c.id)) return "só para clientes escolhidos";
      break;
    case "novos":
      if (!c || c.comprasAntes > 0) return "só na primeira compra";
      break;
    case "sumidos":
      if (!c || c.diasSemComprar === null || c.diasSemComprar < p.clientes.dias) return `só para quem sumiu há ${p.clientes.dias}+ dias`;
      break;
    case "nCompraMes":
      if (!c || c.comprasNoMes + 1 !== p.clientes.n) return `só na ${p.clientes.n}ª compra do mês`;
      break;
    case "marcacao":
      if (!c || !c.flags.includes(p.clientes.flag)) return `só para ${p.clientes.flag}`;
      break;
  }
  const u = ctx.usos[p.id] ?? { total: 0, doCliente: 0 };
  if (p.limiteTotal !== null && u.total >= p.limiteTotal) return "esgotou";
  if (p.limitePorCliente !== null && c && u.doCliente >= p.limitePorCliente) return "cliente já usou";
  if (p.limitePorCliente !== null && !c) return "precisa escolher o cliente";
  return null;
}

/** Desconto de uma promoção sobre os totais ATUAIS (depois das já escolhidas). */
function calcular(p: Promocao, itens: ItemPromo[], atual: Record<string, Cents>, ctx: ContextoPromo): { porItem: Record<string, Cents>; frete: boolean; falta: string | null } {
  const porItem: Record<string, Cents> = {};
  if (p.classe === "frete") {
    const alvo = itens.filter((i) => noAlvo(p, i));
    const falta = faltaMinimo(p, alvo, atual);
    return { porItem, frete: !falta && ctx.freteCents > 0, falta };
  }
  const alvo = itens.filter((i) => noAlvo(p, i) && (p.classe === "pedido" || !i.descontoManual));
  const falta = faltaMinimo(p, alvo, atual);
  if (falta || !alvo.length) return { porItem, frete: false, falta: falta ?? "nenhum item entra" };
  const v = p.valor;
  if (p.classe === "pedido") {
    const totais = alvo.map((i) => atual[i.chave] ?? 0);
    const soma = totais.reduce((s, x) => s + x, 0);
    const desc = v.tipo === "percent" ? Math.round((soma * v.bps) / 10000) : v.tipo === "fixo" ? Math.min(v.cents, soma) : 0;
    ratear(totais, desc).forEach((d, k) => (porItem[alvo[k]!.chave] = d));
    return { porItem, frete: false, falta: null };
  }
  for (const i of alvo) {
    const t = atual[i.chave] ?? 0;
    let d = 0;
    if (v.tipo === "percent") d = Math.round((t * v.bps) / 10000);
    else if (v.tipo === "fixo") d = v.cents;
    else if (v.tipo === "porGrama") d = t - Math.round((i.dg * v.centsPorGrama) / DG_POR_GRAMA);
    else if (v.tipo === "leveGanhe" && v.compraDg > 0 && v.ganhaDg > 0) {
      const gratis = Math.floor(i.dg / (v.compraDg + v.ganhaDg)) * v.ganhaDg;
      d = Math.round(((t * gratis) / i.dg) * (v.bps / 10000));
    }
    d = Math.max(0, Math.min(d, t)); // nunca acréscimo, nunca abaixo de zero
    if (d > 0) porItem[i.chave] = d;
  }
  return { porItem, frete: false, falta: null };
}

function faltaMinimo(p: Promocao, alvo: ItemPromo[], atual: Record<string, Cents>): string | null {
  if (p.minimo.tipo === "gramas") {
    const dg = alvo.reduce((s, i) => s + i.dg, 0);
    if (dg < p.minimo.dg) return `faltam ${formatGrams(p.minimo.dg - dg)}`;
  } else if (p.minimo.tipo === "valor") {
    const v = alvo.reduce((s, i) => s + (atual[i.chave] ?? 0), 0);
    if (v < p.minimo.cents) return `faltam R$ ${((p.minimo.cents - v) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
  }
  return null;
}

const ORDEM_CLASSE: Record<ClassePromo, number> = { produtos: 0, pedido: 1, frete: 2 };

/** Aplica as promoções na ordem dada (produtos → pedido → frete), pulando as que não combinam. */
function aplicarEmOrdem(lista: Promocao[], itens: ItemPromo[], ctx: ContextoPromo) {
  const atual: Record<string, Cents> = Object.fromEntries(itens.map((i) => [i.chave, i.totalCents]));
  const aplicadas: PromoAplicada[] = [];
  const ordenada = [...lista].sort((a, b) => ORDEM_CLASSE[a.classe] - ORDEM_CLASSE[b.classe]);
  for (const p of ordenada) {
    if (aplicadas.some((a) => !p.combina[a.classe] || !lista.find((q) => q.id === a.id)!.combina[p.classe])) continue;
    const r = calcular(p, itens, atual, ctx);
    const desconto = Object.values(r.porItem).reduce((s, x) => s + x, 0);
    if (desconto <= 0 && !r.frete) continue;
    for (const [k, d] of Object.entries(r.porItem)) atual[k] = (atual[k] ?? 0) - d;
    aplicadas.push({ id: p.id, nome: p.nome, classe: p.classe, descontoCents: desconto, porItem: r.porItem, freteGratis: r.frete });
  }
  const total = aplicadas.reduce((s, a) => s + a.descontoCents + (a.freteGratis ? ctx.freteCents : 0), 0);
  return { aplicadas, total };
}

/**
 * Escolhe e calcula as promoções que valem para esta venda.
 * Testa as combinações possíveis (até 8 promoções elegíveis, 256 conjuntos) e fica com a de maior desconto
 * total; empate fica com a de melhor prioridade.
 */
export function avaliarPromocoes(promos: readonly Promocao[], itens: readonly ItemPromo[], ctx: ContextoPromo): ResultadoPromo {
  const lista = [...itens];
  const quase: ResultadoPromo["quase"] = [];
  const elegiveis: Promocao[] = [];
  for (const p of promos) {
    const m = motivoInelegivel(p, ctx);
    if (m) continue;
    const base = Object.fromEntries(lista.map((i) => [i.chave, i.totalCents]));
    const r = calcular(p, lista, base, ctx);
    if (r.falta && !Object.keys(r.porItem).length && !r.frete) {
      if (r.falta !== "nenhum item entra") quase.push({ id: p.id, nome: p.nome, motivo: r.falta });
      continue;
    }
    elegiveis.push(p);
  }
  const cands = elegiveis.sort((a, b) => a.prioridade - b.prioridade).slice(0, 8);

  let melhor = { aplicadas: [] as PromoAplicada[], total: 0, prioridade: Infinity };
  for (let mascara = 1; mascara < 1 << cands.length; mascara++) {
    const conjunto = cands.filter((_, k) => mascara & (1 << k));
    const r = aplicarEmOrdem(conjunto, lista, ctx);
    if (r.aplicadas.length !== conjunto.length) continue; // algum não combinou: outro conjunto cobre
    const prio = Math.min(...conjunto.map((p) => p.prioridade));
    if (r.total > melhor.total || (r.total === melhor.total && r.total > 0 && prio < melhor.prioridade)) melhor = { ...r, prioridade: prio };
  }

  const porItem: Record<string, Cents> = {};
  for (const a of melhor.aplicadas) for (const [k, d] of Object.entries(a.porItem)) porItem[k] = (porItem[k] ?? 0) + d;
  return {
    aplicadas: melhor.aplicadas,
    porItem,
    descontoItensCents: Object.values(porItem).reduce((s, x) => s + x, 0),
    freteGratis: melhor.aplicadas.some((a) => a.freteGratis),
    quase,
  };
}

/** Texto curto da promoção ("10% em todos", "Leve 10 g, ganhe 1 g"...). */
export function descreverPromo(p: Pick<Promocao, "classe" | "valor" | "alvo" | "minimo">): string {
  const v = p.valor;
  const quanto =
    v.tipo === "percent"
      ? `${(v.bps / 100).toLocaleString("pt-BR")}% off`
      : v.tipo === "fixo"
        ? `R$ ${(v.cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} off${p.classe === "produtos" ? " por item" : ""}`
        : v.tipo === "porGrama"
          ? `R$ ${(v.centsPorGrama / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}/g`
          : v.tipo === "leveGanhe"
            ? `leve ${v.compraDg / 10} g, ganhe ${v.ganhaDg / 10} g${v.bps < 10000 ? ` com ${v.bps / 100}% off` : ""}`
            : "frete grátis";
  const onde = p.classe === "pedido" ? "no pedido" : p.alvo.tipo === "todos" ? (p.classe === "frete" ? "" : "em tudo") : p.alvo.tipo === "produtos" ? `em ${p.alvo.ids.length} produto(s)` : `em ${p.alvo.nomes.join(", ")}`;
  const min = p.minimo.tipo === "gramas" ? ` a partir de ${formatGrams(p.minimo.dg)}` : p.minimo.tipo === "valor" ? ` acima de R$ ${(p.minimo.cents / 100).toLocaleString("pt-BR")}` : "";
  return `${quanto} ${onde}${min}`.replace(/\s+/g, " ").trim();
}
