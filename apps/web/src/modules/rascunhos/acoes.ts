"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { CHAVE_VENDA, type DadosFormulario, type ResumoVenda } from "./tipos";

const chaveOk = (c: string) => typeof c === "string" && c.length > 2 && c.length <= 300 && c.startsWith("f:");

/** Rascunhos de formulário de uma tela (chaves que começam com o prefixo). */
export async function lerRascunhosForm(prefixo: string): Promise<Record<string, DadosFormulario>> {
  if (!chaveOk(prefixo)) return {};
  const sb = await createClient();
  const like = prefixo.replace(/[\\%_]/g, (m) => "\\" + m) + "%";
  const { data, error } = await sb.from("rascunhos").select("chave, dados").eq("tipo", "formulario").like("chave", like).limit(50);
  if (error) return {};
  return Object.fromEntries((data ?? []).map((r) => [r.chave as string, r.dados as DadosFormulario]));
}

export async function salvarRascunhoForm(chave: string, dados: DadosFormulario): Promise<boolean> {
  if (!chaveOk(chave) || !Array.isArray(dados?.a) || !Array.isArray(dados?.v) || dados.a.length !== dados.v.length || dados.a.length > 300) return false;
  const v = dados.v.map((x) => (typeof x === "boolean" ? x : String(x).slice(0, 5000)));
  const sb = await createClient();
  const { error } = await sb
    .from("rascunhos")
    .upsert({ chave, tipo: "formulario", dados: { a: dados.a.map((x) => String(x).slice(0, 120)), v }, updated_at: new Date().toISOString() }, { onConflict: "owner_id,chave" });
  return !error;
}

export async function apagarRascunhosForm(chaves: string[]): Promise<void> {
  const ok = chaves.filter(chaveOk).slice(0, 50);
  if (!ok.length) return;
  const sb = await createClient();
  await sb.from("rascunhos").delete().eq("tipo", "formulario").in("chave", ok);
}

/** Guarda a Nova venda enquanto preenche. */
export async function salvarVendaNaoConcluida(id: string, dados: unknown, titulo: string, resumo: ResumoVenda): Promise<boolean | "concluida"> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  const sb = await createClient();
  // Rascunho de uma venda já registrada (ou excluída) não se mexe mais: o formulário começa um rascunho novo.
  const { data: atual } = await sb.from("rascunhos").select("excluido_em").eq("id", id).maybeSingle();
  if (atual?.excluido_em) return "concluida";
  const { error } = await sb.from("rascunhos").upsert(
    { id, chave: CHAVE_VENDA(id), tipo: "venda", titulo: titulo.slice(0, 200), resumo, dados, updated_at: new Date().toISOString() },
    { onConflict: "owner_id,chave" },
  );
  return !error;
}

/** Venda registrada: o rascunho sai de cena (sem ir para Exclusões, porque virou venda). */
export async function concluirVendaNaoConcluida(id: string): Promise<void> {
  const sb = await createClient();
  await sb.from("rascunhos").update({ excluido_em: new Date().toISOString() }).eq("id", id).eq("tipo", "venda");
}

export async function arquivarVendaNaoConcluida(id: string, arquivar: boolean): Promise<{ erro: string } | { ok: true }> {
  const sb = await createClient();
  const { error } = await sb
    .from("rascunhos")
    .update({ arquivado_em: arquivar ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("tipo", "venda");
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Exclui (vai para o Histórico de exclusões). Devolve o id da exclusão para o "Desfazer". */
export async function excluirVendaNaoConcluida(id: string): Promise<{ erro: string } | { exclusao: string }> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("excluir_rascunho", { p_id: id });
  if (error) return { erro: error.message };
  refresh();
  return { exclusao: data as string };
}

export async function desfazerExclusaoRascunho(exclusao: string): Promise<void> {
  const sb = await createClient();
  const { error } = await sb.rpc("restaurar_exclusao", { p_exclusao: exclusao });
  if (error) throw new Error(error.message);
  refresh();
}
