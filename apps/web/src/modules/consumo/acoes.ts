"use server";

import { refresh } from "next/cache";
import { parseGrams } from "@ct/core";
import { createClient } from "@/lib/supabase/server";

type Resultado = { ok: true; id: string } | { erro: string };

export async function registrarConsumo(entrada: { produtoId: string; gramas: string; data: string; obs: string }): Promise<Resultado> {
  if (!entrada.produtoId) return { erro: "Escolha o produto." };
  const qtd = parseGrams(entrada.gramas.trim());
  if (!qtd || qtd <= 0) return { erro: "Quantidade inválida. Ex.: 1,5" };
  if (entrada.data && !/^\d{4}-\d{2}-\d{2}$/.test(entrada.data)) return { erro: "Data inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("registrar_consumo", {
    p_produto: entrada.produtoId,
    p_quantidade: qtd,
    p_data: entrada.data || null,
    p_obs: entrada.obs.trim().slice(0, 500) || null,
  });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true, id: String(data) };
}

/** Devolve as gramas aos mesmos lotes; fica no Histórico de exclusões. */
export async function desfazerConsumo(id: string): Promise<{ ok: true } | { erro: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("desfazer_consumo", { p_id: id });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function refazerConsumo(id: string): Promise<{ ok: true } | { erro: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("refazer_consumo", { p_id: id });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}
