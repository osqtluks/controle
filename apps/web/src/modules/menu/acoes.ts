"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { COR_VALIDA } from "./cores";
import { CABECALHO_PADRAO, FONTES_TITULO, LETRAS_ASSINATURA, type CabecalhoMenu, type DescricaoVitrine, type PrefsMenu } from "./tipos";

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function cabecalhoLimpo(c: Partial<CabecalhoMenu> | undefined): CabecalhoMenu {
  const x = { ...CABECALHO_PADRAO, ...(c ?? {}) };
  return {
    estilo: x.estilo === "simples" ? "simples" : "cartaz",
    chamada: texto(x.chamada, 40),
    assinatura: texto(x.assinatura, 30),
    fonte: FONTES_TITULO.some((f) => f.id === x.fonte) ? x.fonte : "cartaz",
    letra: LETRAS_ASSINATURA.some((f) => f.id === x.letra) ? x.letra : "caneta",
    cor: typeof x.cor === "string" && COR_VALIDA.test(x.cor) ? x.cor : null,
    corAssinatura: typeof x.corAssinatura === "string" && /^#[0-9a-f]{6}$/.test(x.corAssinatura) ? x.corAssinatura : null,
    inclinado: x.inclinado !== false,
  };
}

export async function salvarPrefsMenu(menu: PrefsMenu) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) throw new Error("Sessão expirada.");
  const limpo: PrefsMenu = {
    titulo: texto(menu.titulo, 60),
    subtitulo: texto(menu.subtitulo, 120).replace(/\n{3,}/g, "\n\n"),
    mostrar_estoque: !!menu.mostrar_estoque,
    cabecalho: cabecalhoLimpo(menu.cabecalho),
    filtro: Array.isArray(menu.filtro) ? [...new Set(menu.filtro.filter((x) => typeof x === "string" && /^[cl]:/.test(x)).map((x) => x.slice(0, 80)))].slice(0, 200) : [],
    ordem: Array.isArray(menu.ordem) ? [...new Set(menu.ordem.filter((x) => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)))].slice(0, 1000) : [],
  };
  const { error } = await supabase
    .from("preferencias")
    .upsert({ owner_id: uid, menu: limpo, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  refresh();
}

// ── Descrições vitrine ──

/** Cria uma descrição vitrine e já deixa ela escolhida no Menu. */
export async function criarDescricao(produtoId: string, texto: string): Promise<DescricaoVitrine | { erro: string }> {
  const t = texto.trim();
  if (!t) return { erro: "Escreva a descrição." };
  if (t.length > 400) return { erro: "No máximo 400 letras." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("produto_descricoes")
    .insert({ produto_id: produtoId, texto: t })
    .select("id, produto_id, texto")
    .single();
  if (error) return { erro: error.message };
  await supabase.from("produtos").update({ menu_descricao_id: data.id, menu_sem_descricao: false }).eq("id", produtoId);
  refresh();
  return data as DescricaoVitrine;
}

export async function editarDescricao(id: string, texto: string) {
  const t = texto.trim();
  if (!t || t.length > 400) throw new Error("Descrição vazia ou longa demais (até 400 letras).");
  const supabase = await createClient();
  const { error } = await supabase.from("produto_descricoes").update({ texto: t }).eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

/** Apaga a vitrine. O Menu volta para a padrão. "Desfazer" usa recriarDescricao. */
export async function excluirDescricao(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("produto_descricoes").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function recriarDescricao(d: DescricaoVitrine, escolhida: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("produto_descricoes").insert({ id: d.id, produto_id: d.produto_id, texto: d.texto });
  if (error) throw new Error(error.message);
  if (escolhida) await supabase.from("produtos").update({ menu_descricao_id: d.id }).eq("id", d.produto_id);
  refresh();
}
