import "server-only";
import { CATEGORIAS_PADRAO } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import type { Carteira, Categoria, LancamentoLinha } from "./tipos";

/** Carteiras, categorias e todos os lançamentos (uso pessoal: volume pequeno). Cria o básico na primeira vez. */
export async function dadosFinancas(): Promise<{ carteiras: Carteira[]; categorias: Categoria[]; lancamentos: LancamentoLinha[] }> {
  const sb = await createClient();
  let [{ data: carteiras }, { data: categorias }] = await Promise.all([
    sb.from("fin_carteiras").select("id, nome, tipo, saldo_inicial_cents, arquivada, ordem").order("ordem").order("created_at"),
    sb.from("fin_categorias").select("id, nome, tipo, emoji, orcamento_cents, arquivada").order("nome"),
  ]);
  if (!carteiras?.length) {
    const { data } = await sb
      .from("fin_carteiras")
      .insert([
        { nome: "Banco", tipo: "banco", ordem: 0 },
        { nome: "Dinheiro", tipo: "dinheiro", ordem: 1 },
      ])
      .select("id, nome, tipo, saldo_inicial_cents, arquivada, ordem");
    carteiras = data ?? [];
  }
  if (!categorias?.length) {
    const { data } = await sb.from("fin_categorias").insert(CATEGORIAS_PADRAO).select("id, nome, tipo, emoji, orcamento_cents, arquivada");
    categorias = (data ?? []).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }
  const { data: lancamentos, error } = await sb
    .from("fin_lancamentos")
    .select("id, tipo, carteira_id, destino_id, categoria_id, valor_cents, data, descricao, estornado_em, created_at")
    .order("data", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(20000);
  if (error) throw new Error(error.message);
  return { carteiras: carteiras as Carteira[], categorias: categorias as Categoria[], lancamentos: (lancamentos ?? []) as LancamentoLinha[] };
}
