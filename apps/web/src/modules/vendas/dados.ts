import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Venda } from "./tipos";

const SELECT =
  "id, numero, cliente_id, data, pagamento, brinde, tipo, margem_bps, frete_cents, desconto_geral_motivo, vencimento, observacoes, subtotal_cents, desconto_cents, total_cents, custo_cents, cancelada_em, desconto_geral_tipo, desconto_geral_bps, desconto_geral_cents, cupom_codigo, corrige_venda_id, correcao, cliente:pessoas(nome), itens:venda_itens(id, produto_id, quantidade_dg, faixa, preco_lista_cents_por_grama, desconto_tipo, desconto_valor, subtotal_cents, desconto_cents, total_cents, custo_cents, desconto_geral_cents, produto:produtos(nome))";

export async function listarVendas(limite = 1000): Promise<Venda[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("vendas").select(SELECT).order("data", { ascending: false }).limit(limite);
  if (error) throw new Error(`Não foi possível carregar as vendas: ${error.message}`);
  return (data ?? []) as unknown as Venda[];
}

export async function obterVenda(id: string): Promise<Venda | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("vendas").select(SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(`Não foi possível carregar a venda: ${error.message}`);
  return (data as unknown as Venda) ?? null;
}

/** Vendas não canceladas a partir de uma data (para resumos do Painel). */
export async function totaisDesde(desdeISO: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vendas")
    .select("total_cents, custo_cents, data")
    .is("cancelada_em", null)
    .eq("brinde", false)
    .gte("data", desdeISO);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export interface DesempenhoProduto {
  produto_id: string;
  faturado_cents: number;
  custo_vendido_cents: number;
  vendido_dg: number;
  vendas: number;
  investido_cents: number;
  comprado_dg: number;
}

export async function desempenhoDosProdutos(): Promise<Map<string, DesempenhoProduto>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("produtos_desempenho").select("*");
  if (error) throw new Error(error.message);
  return new Map((data as DesempenhoProduto[]).map((d) => [d.produto_id, d]));
}

/** Vendas ligadas por correção: a que esta corrige e a que corrigiu esta (se valendo). */
export async function ligacoesCorrecao(v: { id: string; corrige_venda_id: string | null }) {
  const supabase = await createClient();
  const [a, b] = await Promise.all([
    v.corrige_venda_id
      ? supabase.from("vendas").select("id, numero").eq("id", v.corrige_venda_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("vendas").select("id, numero").eq("corrige_venda_id", v.id).is("cancelada_em", null).maybeSingle(),
  ]);
  return {
    corrige: (a.data as { id: string; numero: number } | null) ?? null,
    corrigidaPor: (b.data as { id: string; numero: number } | null) ?? null,
  };
}

/** Para "Corrigir venda": as gramas que essa venda tirou de cada lote (voltam ao corrigir) e se teve promoção. */
export async function saidasDaVenda(id: string) {
  const supabase = await createClient();
  const [m, pr] = await Promise.all([
    supabase.from("movimentos_estoque").select("produto_id, lote_id, quantidade_dg, custo_cents").eq("venda_id", id).eq("tipo", "saida"),
    supabase.from("venda_promocoes").select("id", { count: "exact", head: true }).eq("venda_id", id),
  ]);
  if (m.error) throw new Error(m.error.message);
  return {
    saidas: (m.data ?? []).map((x) => ({
      produtoId: x.produto_id as string,
      loteId: x.lote_id as string,
      dg: Math.abs(x.quantidade_dg as number),
      custoCents: Math.abs(x.custo_cents as number),
    })),
    tevePromocao: (pr.count ?? 0) > 0,
  };
}
