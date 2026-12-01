import "server-only";
import { regrasCom, type RegrasVenda } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import { AVISOS_PADRAO, type Avisos, type UsoArmazenamento } from "./tipos";

export async function lerAvisosCompletos(): Promise<Avisos> {
  const sb = await createClient();
  const { data } = await sb.from("preferencias").select("avisos").maybeSingle();
  return { ...AVISOS_PADRAO, ...((data?.avisos as Partial<Avisos>) ?? {}) };
}

export async function usoArmazenamento(): Promise<UsoArmazenamento> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("uso_armazenamento");
  if (error) throw new Error(`Não consegui medir o armazenamento: ${error.message}`);
  return data as UsoArmazenamento;
}

export async function contaAtual(): Promise<{ email: string | null; criadaEm: string | null; ultimoAcesso: string | null }> {
  const sb = await createClient();
  const { data } = await sb.auth.getUser();
  return { email: data.user?.email ?? null, criadaEm: data.user?.created_at ?? null, ultimoAcesso: data.user?.last_sign_in_at ?? null };
}

/** Quando foi o último backup baixado (null = nunca). */
export async function ultimoBackup(): Promise<string | null> {
  const sb = await createClient();
  const { data } = await sb.from("preferencias").select("ultimo_backup").maybeSingle();
  return (data?.ultimo_backup as string | null) ?? null;
}

/** Regras de venda configuradas (o que não foi configurado vem do padrão). */
export async function lerRegras(): Promise<RegrasVenda> {
  const sb = await createClient();
  const { data } = await sb.from("preferencias").select("regras").maybeSingle();
  return regrasCom((data?.regras as Partial<RegrasVenda>) ?? null);
}
