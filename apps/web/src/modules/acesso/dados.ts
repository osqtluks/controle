import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Aparelho, Situacao } from "./tipos";

export async function situacaoAcesso(): Promise<Situacao | null> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("acesso_situacao");
  if (error) return null;
  return data as Situacao;
}

/** Aparelhos liberados (e pedidos dos últimos 10 min) + qual é este. */
export async function listarAparelhos(): Promise<{ aparelhos: Aparelho[]; este: string | null; codigosRestantes: number }> {
  const sb = await createClient();
  const desde = new Date(Date.now() - 10 * 60_000).toISOString();
  const [{ data, error }, { data: claims }, { data: restam }] = await Promise.all([
    sb
      .from("acessos")
      .select("session_id, tipo, aparelho, ip, pedido_em, aprovado_em, expira_em, created_at")
      .or(`aprovado_em.not.is.null,pedido_em.gte.${desde}`)
      .order("created_at", { ascending: false }),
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
