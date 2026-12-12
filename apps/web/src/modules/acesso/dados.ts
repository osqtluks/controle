import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Aparelho, Situacao } from "./tipos";

export async function situacaoAcesso(): Promise<Situacao | null> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("acesso_situacao");
  if (error) return null;
  return data as Situacao;
}

/** Aparelhos liberados (e pedidos dos últimos 10 min) de todas as contas + qual é este. */
export async function listarAparelhos(): Promise<{ aparelhos: Aparelho[]; este: string | null; codigosRestantes: number }> {
  const sb = await createClient();
  // Todas as contas: a principal e as sessões de teste dela (o celular principal é o ADM geral).
  const [{ data, error }, { data: claims }, { data: restam }] = await Promise.all([
    sb.rpc("acesso_painel"),
    sb.auth.getClaims(),
    sb.rpc("acesso_codigos_restantes"),
  ]);
  if (error) throw new Error(error.message);
  return {
    aparelhos: (data ?? []) as Aparelho[],
    este: (claims?.claims?.session_id as string | undefined) ?? null,
    codigosRestantes: (restam as number | null) ?? 0,
  };
}
