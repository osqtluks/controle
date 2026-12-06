"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { NA_TABELA, type EntidadeTabela, type TipoArquivado } from "./tipos";

type R = { ok: true } | { erro: string };
const uuid = (x: string) => /^[0-9a-f-]{36}$/i.test(x);

/** Arquiva ou tira do Arquivo qualquer coisa que pode ser arquivada. */
export async function arquivar(tipo: TipoArquivado, id: string, sim: boolean): Promise<R> {
  if (!uuid(id)) return { erro: "item inválido" };
  const sb = await createClient();
  const agora = new Date().toISOString();
  let error: { message: string } | null = null;
  if ((NA_TABELA as readonly string[]).includes(tipo)) {
    ({ error } = await sb.rpc("arquivar", { p_entidade: tipo as EntidadeTabela, p_id: id, p_arquivar: sim }));
  } else if (tipo === "pessoa") {
    ({ error } = await sb.from("pessoas").update({ arquivada: sim, updated_at: agora }).eq("id", id).is("excluida_em", null));
  } else if (tipo === "carteira") {
    ({ error } = await sb.from("fin_carteiras").update({ arquivada: sim }).eq("id", id));
  } else if (tipo === "categoria") {
    ({ error } = await sb.from("fin_categorias").update({ arquivada: sim }).eq("id", id));
  } else if (tipo === "planta") {
    ({ error } = await sb.from("cult_plantas").update({ arquivada: sim, updated_at: agora }).eq("id", id));
  } else if (tipo === "ambiente") {
    ({ error } = await sb.from("cult_ambientes").update({ arquivado: sim, updated_at: agora }).eq("id", id));
  } else return { erro: "não dá para arquivar isso" };
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}
