import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Consumo } from "./tipos";

export async function listarConsumos(produtoId?: string): Promise<Consumo[]> {
  const supabase = await createClient();
  let q = supabase
    .from("consumos")
    .select("id, produto_id, data, quantidade_dg, custo_cents, observacoes, desfeito_em, created_at, produtos(nome)")
    .order("data", { ascending: false })
    .order("created_at", { ascending: false });
  if (produtoId) q = q.eq("produto_id", produtoId);
  const { data, error } = await q;
  if (error) throw new Error(`Não foi possível carregar o consumo: ${error.message}`);
  return (data ?? []).map(({ produtos, ...c }) => ({
    ...c,
    custo_cents: Number(c.custo_cents),
    produto_nome: (produtos as unknown as { nome: string } | null)?.nome ?? "—",
  })) as Consumo[];
}
