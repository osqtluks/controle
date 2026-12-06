import type { Discount } from "@ct/core";
import { parseBRL, rotuloFaixa } from "@ct/core";

export interface Venda {
  id: string;
  numero: number;
  cliente_id: string | null;
  data: string;
  pagamento: "pago" | "fiado";
  /** Brinde: saiu do estoque sem valor; fora de faturamento e lucro. */
  brinde: boolean;
  /** normal | colaborador (custo + margem) | pagamento_entrega (entregador recebe em produto) */
  tipo: "normal" | "colaborador" | "pagamento_entrega";
  margem_bps: number | null;
  /** Frete cobrado do cliente (fora do faturamento dos produtos). */
  frete_cents: number;
  desconto_geral_motivo: string | null;
  vencimento: string | null;
  observacoes: string | null;
  subtotal_cents: number;
  desconto_cents: number;
  total_cents: number;
  custo_cents: number;
  cancelada_em: string | null;
  desconto_geral_tipo: "none" | "cupom" | "percent";
  desconto_geral_bps: number;
  desconto_geral_cents: number;
  cupom_codigo: string | null;
  /** Esta venda substituiu outra (correção). */
  corrige_venda_id: string | null;
  correcao: { antiga: string; exclusao: string } | null;
  cliente: { nome: string } | null;
  itens: VendaItem[];
}

export interface VendaItem {
  id: string;
  produto_id: string;
  quantidade_dg: number;
  /** "a partir de" em decigramas, como texto ("30", "100"…) */
  faixa: string;
  preco_lista_cents_por_grama: number;
  desconto_tipo: Discount["kind"];
  desconto_valor: number;
  subtotal_cents: number;
  desconto_cents: number;
  total_cents: number;
  custo_cents: number;
  desconto_geral_cents: number;
  produto: { nome: string } | null;
}

/** Desconto como o usuário digita na tela. */
export type TipoDesconto = "none" | "percent" | "fixed" | "perGram";
export interface DescontoDigitado {
  tipo: TipoDesconto;
  valor: string;
}

export const ROTULO_DESCONTO: Record<TipoDesconto, string> = {
  none: "Sem desconto",
  percent: "% de desconto",
  fixed: "R$ de desconto",
  perGram: "Preço por grama combinado",
};

/** "10" (%) → bps; "5,00" → centavos. Inválido → null. */
export function lerDesconto(d: DescontoDigitado): Discount | null {
  if (d.tipo === "none" || !d.valor.trim()) return { kind: "none" };
  if (d.tipo === "percent") {
    const n = Number(d.valor.replace(",", "."));
    return Number.isFinite(n) && n >= 0 && n <= 100 ? { kind: "percent", bps: Math.round(n * 100) } : null;
  }
  const c = parseBRL(d.valor);
  if (c === null || c < 0) return null;
  return d.tipo === "fixed" ? { kind: "fixed", cents: c } : { kind: "perGram", centsPerGram: c };
}

export function descreverDesconto(tipo: TipoDesconto, valor: number): string {
  if (tipo === "percent") return `${(valor / 100).toLocaleString("pt-BR")}%`;
  if (tipo === "fixed") return `−${(valor / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`;
  if (tipo === "perGram") return `${(valor / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/g`;
  return "";
}

const LEGADO: Record<string, number> = { base: 30, de10: 100, de30: 300 };

/** Rótulo da faixa usada no item ("10 g+"). */
export function rotuloDaFaixa(faixa: string): string {
  const dg = LEGADO[faixa] ?? Number(faixa);
  return Number.isFinite(dg) ? rotuloFaixa(dg) : faixa;
}

/** O que a Nova venda sabe de cada cliente (bônus de indicação, brinde do mês, entrega). */
export interface InfoCliente {
  bonusBps: number;
  bonusTexto: string;
  comprasNoMes: number;
  brindeGanho: boolean;
  brindeEntregue: boolean;
  /** Em qual compra do mês sai o brinde (0 = sem brinde). */
  brindeAlvo: number;
  /** Para as promoções (novos, sumidos, Nª compra, marcação...). */
  promo: import("@/modules/promocoes/tipos").ClientePromo;
  horarios: string[];
  endereco: string | null;
  /** Margem de colaborador (custo + X); null = não é colaborador. */
  colaboradorBps: number | null;
}

/** Formulário da Nova venda já preenchido (para "Corrigir venda"). */
export interface InicialVenda {
  venda: { id: string; numero: number };
  dia: string;
  cliente_id: string | null;
  pagamento: "pago" | "fiado";
  obs: string;
  itens: { produto_id: string; quantidade: string; desconto: DescontoDigitado }[];
  geral: { modo: "cupom"; codigo: string } | { modo: "percent"; valor: string } | null;
  entrega: { modo: "retirada" | "entrega"; entregador_id: string | null; frete: string } | null;
  colaborador: boolean;
  /** A venda teve promoção automática: descontos de promoção não vêm preenchidos (o sistema recalcula). */
  tevePromocao: boolean;
}
