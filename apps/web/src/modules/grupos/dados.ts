import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Grupos } from "./tipos";

/** Categorias (as guardadas + as que já estão nos produtos) e listas com seus produtos. */
export async function lerGrupos(): Promise<Grupos> {
  const sb = await createClient();
  const [cats, nosProdutos, listas, itens] = await Promise.all([
    sb.from("produto_categorias").select("nome, ordem"),
    sb.from("produtos").select("categoria").not("categoria", "is", null),
    sb.from("listas").select("id, nome, ordem, created_at").is("excluida_em", null),
    sb.from("lista_produtos").select("lista_id, produto_id, ordem"),
  ]);
  for (const r of [cats, nosProdutos, listas, itens]) if (r.error) throw new Error(r.error.message);

  const porNome = new Map<string, number>();
  for (const c of cats.data ?? []) porNome.set(c.nome as string, c.ordem as number);
  for (const p of nosProdutos.data ?? []) {
    const n = (p.categoria as string).trim();
    if (n && !porNome.has(n)) porNome.set(n, 100_000);
  }
  const categorias = [...porNome]
    .map(([nome, ordem]) => ({ nome, ordem }))
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));

  const doItem = new Map<string, { produto_id: string; ordem: number }[]>();
  for (const i of itens.data ?? []) {
    const xs = doItem.get(i.lista_id as string) ?? [];
    xs.push({ produto_id: i.produto_id as string, ordem: i.ordem as number });
    doItem.set(i.lista_id as string, xs);
  }
  const ls = (listas.data ?? [])
    .map((l) => ({
      id: l.id as string,
      nome: l.nome as string,
      ordem: l.ordem as number,
      criada: l.created_at as string,
      produtos: (doItem.get(l.id as string) ?? []).sort((a, b) => a.ordem - b.ordem).map((x) => x.produto_id),
    }))
    .sort((a, b) => a.ordem - b.ordem || a.criada.localeCompare(b.criada))
    .map((l) => ({ id: l.id, nome: l.nome, ordem: l.ordem, produtos: l.produtos }));

  return { categorias, listas: ls };
}
