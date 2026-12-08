"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { regrasCom, type RegrasVenda } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import { INTERVALOS_ENTREGA, type Avisos } from "./tipos";

/** Salva só as chaves enviadas, juntando com o que já existe. */
export async function salvarPrefAvisos(parcial: Partial<Avisos>): Promise<{ ok: true } | { erro: string }> {
  const limpo: Partial<Avisos> = {};
  if (parcial.resumo_ativo !== undefined) limpo.resumo_ativo = !!parcial.resumo_ativo;
  if (parcial.entregas_ativo !== undefined) limpo.entregas_ativo = !!parcial.entregas_ativo;
  if (parcial.lembretes_ativo !== undefined) limpo.lembretes_ativo = !!parcial.lembretes_ativo;
  if (parcial.tomadas_ativo !== undefined) limpo.tomadas_ativo = !!parcial.tomadas_ativo;
  if (parcial.resumo_hora !== undefined) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(parcial.resumo_hora)) return { erro: "Hora inválida." };
    limpo.resumo_hora = parcial.resumo_hora;
  }
  if (parcial.entregas_min !== undefined) {
    if (!INTERVALOS_ENTREGA.includes(Number(parcial.entregas_min))) return { erro: "Intervalo inválido." };
    limpo.entregas_min = Number(parcial.entregas_min);
  }
  const sb = await createClient();
  const { data: auth } = await sb.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return { erro: "Sessão expirada." };
  const { data: atual } = await sb.from("preferencias").select("owner_id, avisos").maybeSingle();
  const avisos = { ...((atual?.avisos as Record<string, unknown>) ?? {}), ...limpo };
  const { error } = atual
    ? await sb.from("preferencias").update({ avisos, updated_at: new Date().toISOString() }).eq("owner_id", uid)
    : await sb.from("preferencias").insert({ owner_id: uid, avisos });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Sai de todos os aparelhos (celular, PC, navegador de alguém...). */
export async function sairDeTodos() {
  const sb = await createClient();
  await sb.auth.signOut({ scope: "global" });
  redirect("/login");
}

/** Salva as Regras de venda (só campos conhecidos, com faixa conferida; o banco confere de novo). */
export async function salvarRegras(r: RegrasVenda): Promise<{ ok: true } | { erro: string }> {
  const limpo = regrasCom(r);
  // regrasCom descarta o que está fora da faixa: se algo foi descartado, avisa em vez de salvar outro valor.
  if (JSON.stringify(limpo) !== JSON.stringify({ ...limpo, ...r })) return { erro: "Algum valor está fora do permitido." };
  const sb = await createClient();
  const { data: auth } = await sb.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return { erro: "Sessão expirada." };
  const { data: atual } = await sb.from("preferencias").select("owner_id").maybeSingle();
  const { error } = atual
    ? await sb.from("preferencias").update({ regras: limpo, updated_at: new Date().toISOString() }).eq("owner_id", uid)
    : await sb.from("preferencias").insert({ owner_id: uid, regras: limpo });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}
