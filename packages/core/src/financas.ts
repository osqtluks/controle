import type { DataISO } from "./contas";
import type { Cents } from "./money";

/**
 * Finanças pessoais: carteiras (banco, dinheiro, cartão…), lançamentos de entrada/saída
 * e transferências entre carteiras. Lançamento não se apaga: estorna (e dá para reativar).
 */
export type TipoLancamento = "entrada" | "saida" | "transferencia";

export interface Lancamento {
  id: string;
  tipo: TipoLancamento;
  carteiraId: string;
  destinoId: string | null;
  categoriaId: string | null;
  valorCents: Cents;
  data: DataISO;
  estornado: boolean;
}

/** Quanto o lançamento mexe no saldo da carteira (+ entra, − sai). */
export function efeitoNaCarteira(l: Lancamento, carteiraId: string): Cents {
  if (l.estornado) return 0;
  if (l.tipo === "entrada") return l.carteiraId === carteiraId ? l.valorCents : 0;
  if (l.tipo === "saida") return l.carteiraId === carteiraId ? -l.valorCents : 0;
  if (l.carteiraId === carteiraId) return -l.valorCents;
  if (l.destinoId === carteiraId) return l.valorCents;
  return 0;
}

export function saldoCarteira(inicialCents: Cents, lancs: readonly Lancamento[], carteiraId: string, ate?: DataISO): Cents {
  return lancs.reduce((s, l) => (ate && l.data > ate ? s : s + efeitoNaCarteira(l, carteiraId)), inicialCents);
}

export interface ResumoFinancas {
  entradasCents: Cents;
  saidasCents: Cents;
  resultadoCents: Cents;
  /** Por categoria (só entradas/saídas; transferência não é gasto nem ganho). */
  porCategoria: { categoriaId: string | null; tipo: "entrada" | "saida"; cents: Cents; n: number }[];
  porDia: Map<DataISO, { entradas: Cents; saidas: Cents }>;
}

export function resumoFinancas(lancs: readonly Lancamento[], de: DataISO, ate: DataISO): ResumoFinancas {
  let e = 0;
  let s = 0;
  const cat = new Map<string, { categoriaId: string | null; tipo: "entrada" | "saida"; cents: Cents; n: number }>();
  const dia = new Map<DataISO, { entradas: Cents; saidas: Cents }>();
  for (const l of lancs) {
    if (l.estornado || l.tipo === "transferencia" || l.data < de || l.data > ate) continue;
    if (l.tipo === "entrada") e += l.valorCents;
    else s += l.valorCents;
    const k = `${l.tipo}|${l.categoriaId ?? ""}`;
    const c = cat.get(k) ?? { categoriaId: l.categoriaId, tipo: l.tipo, cents: 0, n: 0 };
    c.cents += l.valorCents;
    c.n++;
    cat.set(k, c);
    const d = dia.get(l.data) ?? { entradas: 0, saidas: 0 };
    if (l.tipo === "entrada") d.entradas += l.valorCents;
    else d.saidas += l.valorCents;
    dia.set(l.data, d);
  }
  return {
    entradasCents: e,
    saidasCents: s,
    resultadoCents: e - s,
    porCategoria: [...cat.values()].sort((a, b) => b.cents - a.cents),
    porDia: dia,
  };
}

/** Situação do orçamento: ok (< 80%), atenção (80–100%), estourou (> 100%). */
export function situacaoOrcamento(gasto: Cents, orcamento: Cents | null): "sem" | "ok" | "atencao" | "estourou" {
  if (!orcamento || orcamento <= 0) return "sem";
  const r = gasto / orcamento;
  return r > 1 ? "estourou" : r >= 0.8 ? "atencao" : "ok";
}

/** Categorias criadas na primeira vez que abre Finanças (dá para mudar tudo depois). */
export const CATEGORIAS_PADRAO: { nome: string; tipo: "entrada" | "saida"; emoji: string }[] = [
  { nome: "Mercado", tipo: "saida", emoji: "🛒" },
  { nome: "Comida fora", tipo: "saida", emoji: "🍔" },
  { nome: "Moradia", tipo: "saida", emoji: "🏠" },
  { nome: "Contas (luz, água, net)", tipo: "saida", emoji: "💡" },
  { nome: "Transporte", tipo: "saida", emoji: "🚗" },
  { nome: "Saúde", tipo: "saida", emoji: "💊" },
  { nome: "Lazer", tipo: "saida", emoji: "🎉" },
  { nome: "Compras", tipo: "saida", emoji: "🛍️" },
  { nome: "Assinaturas", tipo: "saida", emoji: "📺" },
  { nome: "Cultivo", tipo: "saida", emoji: "🌱" },
  { nome: "Outros gastos", tipo: "saida", emoji: "📦" },
  { nome: "Retirada do negócio", tipo: "entrada", emoji: "💼" },
  { nome: "Salário / renda", tipo: "entrada", emoji: "💰" },
  { nome: "Outras entradas", tipo: "entrada", emoji: "➕" },
];
