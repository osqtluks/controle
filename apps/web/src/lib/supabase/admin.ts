import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

/**
 * Cliente com a chave SECRETA do Supabase (ignora RLS). Só no servidor, só para o que o app logado
 * não pode fazer sozinho (hoje: sessões de teste). A chave fica na variável SUPABASE_SECRET_KEY
 * (Vercel e .env.local) e nunca vai para o navegador. Sem a chave, devolve null.
 */
export function clienteAdmin() {
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!chave) return null;
  return createClient(SUPABASE_URL, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
