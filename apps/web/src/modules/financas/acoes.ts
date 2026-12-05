"use server";

import { refresh } from "next/cache";
import { parseBRL } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import type { Carteira } from "./tipos";

type Resultado = { ok: true } | { erro: string };

export async function lancar(d: {
  tipo: "entrada" | "saida" | "transferencia";
  valor: string;
  data: string;
  descricao: string;
  carteira_id: string;
  destino_id: string | null;
  categoria_id: string | null;
}): Promise<Resultado> {
  const v = parseBRL(d.valor);
  if (v === null || v <= 0) return { erro: "Valor inválido. Ex.: 49,90" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data)) return { erro: "Data inválida." };
  if (!d.carteira_id) return { erro: "Escolha a carteira." };
  if (d.tipo === "transferencia" && (!d.destino_id || d.destino_id === d.carteira_id)) return { erro: "Escolha a carteira de destino (diferente da origem)." };
  const sb = await createClient();
  const { error } = await sb.from("fin_lancamentos").insert({
    tipo: d.tipo,
    valor_cents: v,
    data: d.data,
    descricao: d.descricao.trim().slice(0, 200) || null,
    carteira_id: d.carteira_id,
    destino_id: d.tipo === "transferencia" ? d.destino_id : null,
    categoria_id: d.tipo === "transferencia" ? null : d.categoria_id || null,
  });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Estornar = "apagar" sem perder o registro; Desfazer = reativar. */
export async function estornarLancamento(id: string, estornar: boolean): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb.rpc("fin_estornar", { p_id: id, p_estornar: estornar });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function salvarCarteira(d: { id?: string; nome: string; tipo: Carteira["tipo"]; saldo_inicial: string; arquivada?: boolean }): Promise<Resultado> {
  const nome = d.nome.trim();
  if (!nome) return { erro: "Dê um nome à carteira." };
  const txt = d.saldo_inicial.trim();
  const neg = txt.startsWith("-");
  const s = txt ? parseBRL(txt.replace(/^-/, "")) : 0;
  if (s === null) return { erro: "Saldo inicial inválido." };
  const sb = await createClient();
  const linha = { nome: nome.slice(0, 60), tipo: d.tipo, saldo_inicial_cents: neg ? -s : s, arquivada: d.arquivada ?? false };
  const { error } = d.id ? await sb.from("fin_carteiras").update(linha).eq("id", d.id) : await sb.from("fin_carteiras").insert(linha);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function salvarCategoria(d: { id?: string; nome: string; tipo: "entrada" | "saida"; emoji: string; orcamento: string; arquivada?: boolean }): Promise<Resultado> {
  const nome = d.nome.trim();
  if (!nome) return { erro: "Dê um nome à categoria." };
  const o = d.orcamento.trim() ? parseBRL(d.orcamento) : null;
  if (d.orcamento.trim() && (o === null || o <= 0)) return { erro: "Orçamento inválido." };
  const sb = await createClient();
  const linha = { nome: nome.slice(0, 60), tipo: d.tipo, emoji: d.emoji.trim().slice(0, 8) || null, orcamento_cents: o, arquivada: d.arquivada ?? false };
  const { error } = d.id ? await sb.from("fin_categorias").update(linha).eq("id", d.id) : await sb.from("fin_categorias").insert(linha);
  if (error) return { erro: error.message.includes("duplicate") ? "Já existe uma categoria com esse nome." : error.message };
  refresh();
  return { ok: true };
}

/** Corrigir um lançamento: o antigo fica estornado (riscado) e o certo entra no lugar, numa operação só. */
export async function corrigirLancamento(
  id: string,
  d: { tipo: "entrada" | "saida" | "transferencia"; valor: string; data: string; descricao: string; carteira_id: string; destino_id: string | null; categoria_id: string | null },
): Promise<{ ok: true; id: string } | { erro: string }> {
  const v = parseBRL(d.valor);
  if (v === null || v <= 0) return { erro: "Valor inválido. Ex.: 49,90" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data)) return { erro: "Data inválida." };
  if (!d.carteira_id) return { erro: "Escolha a carteira." };
  if (d.tipo === "transferencia" && (!d.destino_id || d.destino_id === d.carteira_id)) return { erro: "Escolha a carteira de destino (diferente da origem)." };
  const sb = await createClient();
  const { data, error } = await sb.rpc("fin_corrigir", {
    p_id: id,
    p: {
      tipo: d.tipo,
      valor_cents: v,
      data: d.data,
      descricao: d.descricao.trim().slice(0, 200),
      carteira_id: d.carteira_id,
      destino_id: d.tipo === "transferencia" ? d.destino_id : null,
      categoria_id: d.tipo === "transferencia" ? null : d.categoria_id || null,
    },
  });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true, id: String(data) };
}

/** Desfazer a correção: estorna o novo e reativa o antigo. */
export async function desfazerCorrecaoLancamento(novo: string, antigo: string): Promise<Resultado> {
  const sb = await createClient();
  const a = await sb.rpc("fin_estornar", { p_id: novo, p_estornar: true });
  if (a.error) return { erro: a.error.message };
  const b = await sb.rpc("fin_estornar", { p_id: antigo, p_estornar: false });
  if (b.error) return { erro: b.error.message };
  refresh();
  return { ok: true };
}

/** Quais dessas linhas do extrato já foram importadas (e não desfeitas). */
export async function jaImportados(ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  const sb = await createClient();
  const out: string[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await sb.from("fin_importados").select("identificador").is("desfeito_em", null).in("identificador", ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    out.push(...(data ?? []).map((x) => x.identificador as string));
  }
  return out;
}

export interface LinhaImportar {
  identificador: string;
  data: string;
  valor_cents: number;
  descricao: string;
  chave: string;
  lancar: boolean;
  categoria_id: string | null;
  pessoa_id: string | null;
  conta_id: string | null;
}

/** Grava as linhas revisadas (tudo ou nada). Repetidas são puladas pelo banco. */
export async function importarExtrato(
  carteiraId: string | null,
  linhas: LinhaImportar[],
): Promise<{ lote: string; importadas: number; repetidas: number } | { erro: string }> {
  if (!linhas.length) return { erro: "Nenhuma linha marcada." };
  if (linhas.length > 2000) return { erro: "Arquivo grande demais (máx. 2000 linhas por vez)." };
  for (const l of linhas) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(l.data) || !Number.isSafeInteger(l.valor_cents) || l.valor_cents === 0) return { erro: "Linha inválida no extrato." };
  }
  const sb = await createClient();
  const { data, error } = await sb.rpc("importar_extrato", { p: { carteira_id: carteiraId, linhas } });
  if (error) return { erro: error.message };
  refresh();
  return data as { lote: string; importadas: number; repetidas: number };
}

export async function desfazerImportacao(lote: string): Promise<{ ok: true } | { erro: string }> {
  const sb = await createClient();
  const { error } = await sb.rpc("desfazer_importacao", { p_lote: lote });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}
