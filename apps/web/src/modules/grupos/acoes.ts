"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const nomeLimpo = (n: string) => {
  const t = (n ?? "").replace(/\s+/g, " ").trim();
  if (!t) throw new Error("Escreva um nome.");
  if (t.length > 60) throw new Error("Nome longo demais (até 60 letras).");
  return t;
};
const ids = (xs: string[]) => [...new Set(xs.filter((x) => /^[0-9a-f-]{36}$/i.test(x)))].slice(0, 2000);

// ── Categorias ──

export async function criarCategoria(nome: string): Promise<string> {
  const n = nomeLimpo(nome);
  const sb = await createClient();
  const { error } = await sb.from("produto_categorias").upsert({ nome: n }, { onConflict: "owner_id,nome", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  refresh();
  return n;
}

export async function renomearCategoria(de: string, para: string) {
  const sb = await createClient();
  const { error } = await sb.rpc("renomear_categoria", { p_de: de, p_para: nomeLimpo(para) });
  if (error) throw new Error(error.message);
  refresh();
}

/** A categoria some; os produtos dela ficam sem categoria. Devolve a exclusão (para o Desfazer). */
export async function excluirCategoria(nome: string): Promise<string> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("excluir_categoria", { p_nome: nome });
  if (error) throw new Error(error.message);
  refresh();
  return data as string;
}

/** Põe os produtos numa categoria (null = sem categoria). */
export async function definirCategoria(produtos: string[], nome: string | null) {
  const sb = await createClient();
  const n = nome === null ? null : nomeLimpo(nome);
  if (n) await sb.from("produto_categorias").upsert({ nome: n }, { onConflict: "owner_id,nome", ignoreDuplicates: true });
  const { error } = await sb.from("produtos").update({ categoria: n }).in("id", ids(produtos));
  if (error) throw new Error(error.message);
  refresh();
}

// ── Listas ──

export async function criarLista(nome: string, produtos: string[] = []): Promise<string> {
  const sb = await createClient();
  const { data: ult } = await sb.from("listas").select("ordem").is("excluida_em", null).order("ordem", { ascending: false }).limit(1);
  const { data, error } = await sb
    .from("listas")
    .insert({ nome: nomeLimpo(nome), ordem: ((ult?.[0]?.ordem as number) ?? 0) + 1 })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const ps = ids(produtos);
  if (ps.length) {
    const { error: e2 } = await sb.from("lista_produtos").insert(ps.map((p, i) => ({ lista_id: data.id, produto_id: p, ordem: i })));
    if (e2) throw new Error(e2.message);
  }
  refresh();
  return data.id as string;
}

export async function renomearLista(id: string, nome: string) {
  const sb = await createClient();
  const { error } = await sb.from("listas").update({ nome: nomeLimpo(nome) }).eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function excluirLista(id: string): Promise<string> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("excluir_lista", { p_id: id });
  if (error) throw new Error(error.message);
  refresh();
  return data as string;
}

/** Coloca os produtos no fim da lista (os que já estão nela ficam onde estão). */
export async function colocarNaLista(listaId: string, produtos: string[]) {
  const sb = await createClient();
  const { data: ult } = await sb.from("lista_produtos").select("ordem").eq("lista_id", listaId).order("ordem", { ascending: false }).limit(1);
  const base = ((ult?.[0]?.ordem as number) ?? -1) + 1;
  const { error } = await sb
    .from("lista_produtos")
    .upsert(ids(produtos).map((p, i) => ({ lista_id: listaId, produto_id: p, ordem: base + i })), {
      onConflict: "lista_id,produto_id",
      ignoreDuplicates: true,
    });
  if (error) throw new Error(error.message);
  refresh();
}

export async function tirarDaLista(listaId: string, produtos: string[]) {
  const sb = await createClient();
  const { error } = await sb.from("lista_produtos").delete().eq("lista_id", listaId).in("produto_id", ids(produtos));
  if (error) throw new Error(error.message);
  refresh();
}

/** Arrastou de uma lista para outra. */
export async function moverDeLista(de: string, para: string, produtos: string[]) {
  await colocarNaLista(para, produtos);
  await tirarDaLista(de, produtos);
}

/** Desfaz a exclusão de uma lista ou categoria. */
export async function desfazerExclusaoGrupo(exclusao: string) {
  const sb = await createClient();
  const { error } = await sb.rpc("restaurar_exclusao", { p_exclusao: exclusao });
  if (error) throw new Error(error.message);
  refresh();
}
