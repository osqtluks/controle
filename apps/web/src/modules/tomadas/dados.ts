import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Credenciais } from "@/lib/tuya";
import type { ConexaoTuya, Tomada } from "./tipos";

export async function listarTomadas(): Promise<Tomada[]> {
  const sb = await createClient();
  const { data, error } = await sb
    .from("tomadas")
    .select("id, nome, device_id, codigo, ambiente_id, ordem, ligada, potencia_w, lida_em")
    .order("ordem")
    .order("nome");
  if (error) throw new Error(error.message);
  return (data ?? []) as Tomada[];
}

/** Para a tela: sem a chave secreta. */
export async function lerConexao(): Promise<ConexaoTuya | null> {
  const c = await credenciais();
  if (!c) return null;
  const sb = await createClient();
  const { data } = await sb.from("tuya_conexoes").select("testada_em").maybeSingle();
  return { regiao: c.regiao, access_id: c.access_id, secret_final: c.access_secret.slice(-4), testada_em: data?.testada_em ?? null };
}

/** Para o servidor falar com a Tuya (nunca mandar isto para o navegador). */
export async function credenciais(): Promise<Credenciais | null> {
  const sb = await createClient();
  const { data } = await sb.from("tuya_conexoes").select("regiao, access_id, access_secret").maybeSingle();
  return (data as Credenciais) ?? null;
}
