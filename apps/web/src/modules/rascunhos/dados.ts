import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { RascunhoVenda } from "./tipos";

/** Vendas começadas e não registradas (abertas ou arquivadas). */
export async function vendasNaoConcluidas(arquivadas: boolean): Promise<RascunhoVenda[]> {
  const sb = await createClient();
  let q = sb
    .from("rascunhos")
    .select("id, chave, titulo, resumo, arquivado_em, created_at, updated_at")
    .eq("tipo", "venda")
    .is("excluido_em", null)
    .order("updated_at", { ascending: false });
  q = arquivadas ? q.not("arquivado_em", "is", null) : q.is("arquivado_em", null);
  const { data, error } = await q;
  if (error) throw new Error(`Não foi possível carregar as vendas não concluídas: ${error.message}`);
  return (data ?? []) as RascunhoVenda[];
}

/** O que estava preenchido numa venda pela metade (para continuar). */
export async function dadosDaVendaNaoConcluida(id: string): Promise<{ id: string; dados: unknown; arquivado: boolean } | null> {
  const sb = await createClient();
  const { data } = await sb.from("rascunhos").select("id, dados, arquivado_em").eq("id", id).eq("tipo", "venda").is("excluido_em", null).maybeSingle();
  return data ? { id: data.id as string, dados: data.dados, arquivado: Boolean(data.arquivado_em) } : null;
}
