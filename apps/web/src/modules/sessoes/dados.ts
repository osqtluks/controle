import "server-only";
import { clienteAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Sessao, SituacaoSessoes } from "./tipos";

const REAL = (id: string): Sessao => ({ id, nome: "Real", cor: "#34d399", real: true });

/** Quem está logado e a "família" de contas (a real + as sessões de teste dela). */
export async function familia(): Promise<{ uid: string; dono: string; sessoes: Sessao[]; falha?: string } | null> {
  const sb = await createClient();
  const { data } = await sb.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return null;
  const admin = clienteAdmin();
  if (!admin) return { uid, dono: uid, sessoes: [] };
  // Erro aqui (chave errada, permissão…) não pode derrubar as páginas: segue como se não houvesse sessões.
  const { data: minha, error: e1 } = await admin.from("sessoes").select("dono_id").eq("usuario_id", uid).maybeSingle();
  const dono = (minha?.dono_id as string | undefined) ?? uid;
  const { data: lista, error } = e1
    ? { data: [], error: e1 }
    : await admin.from("sessoes").select("usuario_id, nome, cor").eq("dono_id", dono).order("created_at");
  if (error) {
    console.error("[sessões]", error.message);
    return { uid, dono: uid, sessoes: [], falha: error.message };
  }
  return {
    uid,
    dono,
    sessoes: (lista ?? []).map((s) => ({ id: s.usuario_id as string, nome: s.nome as string, cor: s.cor as string, real: false })),
  };
}

export async function situacaoSessoes(): Promise<SituacaoSessoes | null> {
  const f = await familia();
  if (!f) return null;
  const lista = [REAL(f.dono), ...f.sessoes];
  return { configurado: clienteAdmin() !== null && !f.falha, falha: f.falha ?? null, atual: lista.find((s) => s.id === f.uid) ?? REAL(f.uid), lista };
}
