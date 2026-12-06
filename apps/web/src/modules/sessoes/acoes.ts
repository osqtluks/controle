"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { clienteAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { familia } from "./dados";
import { CORES_SESSAO, MAX_SESSOES } from "./tipos";

type Resultado = { erro: string } | undefined;
const SEM_CHAVE = "Sessões ainda não configuradas: falta a chave secreta do Supabase no servidor (SUPABASE_SECRET_KEY).";

/** Entra na conta `alvo` (a real ou uma sessão da mesma família), sem senha, pelo servidor. */
async function entrarComo(alvo: string): Promise<Resultado> {
  const admin = clienteAdmin();
  if (!admin) return { erro: SEM_CHAVE };
  const { data: u, error: e1 } = await admin.auth.admin.getUserById(alvo);
  if (e1 || !u.user?.email) return { erro: "Não achei essa conta." };
  const { data: link, error: e2 } = await admin.auth.admin.generateLink({ type: "magiclink", email: u.user.email });
  if (e2 || !link.properties?.hashed_token) return { erro: `Não foi possível trocar: ${e2?.message ?? "sem token"}` };
  const sb = await createClient();
  // Aparelho liberado (QR/senha rápida)? A sessão nova herda a mesma liberação; sem liberação, não troca.
  const [{ data: sit }, { data: antes }] = await Promise.all([sb.rpc("acesso_situacao"), sb.auth.getClaims()]);
  if (!(sit as { autorizado?: boolean } | null)?.autorizado) return { erro: "Libere este aparelho (QR ou senha rápida) antes de trocar de sessão." };
  const sidAntes = antes?.claims?.session_id as string | undefined;
  const { data: herda } = sidAntes
    ? await admin.from("acessos").select("tipo, aparelho, ip, aprovado_em, expira_em, desbloqueado_ate").eq("session_id", sidAntes).maybeSingle()
    : { data: null };
  const { error: e3 } = await sb.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
  if (e3) return { erro: `Não foi possível trocar: ${e3.message}` };
  if (herda) {
    const { data: depois } = await sb.auth.getClaims();
    const sid = depois?.claims?.session_id as string | undefined;
    if (sid) {
      const { error: e4 } = await admin.from("acessos").upsert({ session_id: sid, owner_id: alvo, ...herda, aprovado_por: sidAntes });
      if (e4) console.error("[sessoes] não herdou a liberação do aparelho:", e4.message);
    }
  }
}

export async function trocarSessao(alvo: string): Promise<Resultado> {
  const f = await familia();
  if (!f) return { erro: "Sessão expirada. Entre de novo." };
  if (alvo === f.uid) return;
  if (alvo !== f.dono && !f.sessoes.some((s) => s.id === alvo)) return { erro: "Essa sessão não é sua." };
  const r = await entrarComo(alvo);
  if (r) return r;
  redirect("/");
}

export async function criarSessao(nomeTxt: string): Promise<Resultado> {
  const admin = clienteAdmin();
  if (!admin) return { erro: SEM_CHAVE };
  const f = await familia();
  if (!f) return { erro: "Sessão expirada. Entre de novo." };
  const nome = nomeTxt.trim().replace(/\s+/g, " ").slice(0, 60);
  if (!nome) return { erro: "Dê um nome para a sessão (ex.: Teste do cliente)." };
  if (f.sessoes.length >= MAX_SESSOES) return { erro: `Já tem ${MAX_SESSOES} sessões. Apague alguma antes.` };

  // Conta à parte, sem senha (só se entra por aqui) e sem e-mail de verdade.
  const email = `sessao-${crypto.randomUUID()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { sessao_de_teste: true, nome } });
  if (error || !data.user) return { erro: `Não foi possível criar: ${error?.message ?? "erro"}` };
  const cor = CORES_SESSAO[f.sessoes.length % CORES_SESSAO.length]!;
  const { error: e2 } = await admin.from("sessoes").insert({ usuario_id: data.user.id, dono_id: f.dono, nome, cor });
  if (e2) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { erro: `Não foi possível criar: ${e2.message}` };
  }
  const r = await entrarComo(data.user.id);
  if (r) return r;
  redirect("/");
}

/** Apaga a sessão de teste e TUDO dela (fotos incluídas). A conta real nunca é apagada por aqui. */
export async function apagarSessao(id: string): Promise<Resultado> {
  const admin = clienteAdmin();
  if (!admin) return { erro: SEM_CHAVE };
  const f = await familia();
  if (!f) return { erro: "Sessão expirada. Entre de novo." };
  if (id === f.dono || !f.sessoes.some((s) => s.id === id)) return { erro: "Essa sessão não é sua." };

  // Estando dentro dela, volta para a real antes.
  const estavaDentro = f.uid === id;
  if (estavaDentro) {
    const r = await entrarComo(f.dono);
    if (r) return r;
  }
  for (const bucket of ["produtos", "cultivo"]) {
    const { data: arquivos } = await admin.storage.from(bucket).list(id, { limit: 1000 });
    if (arquivos?.length) await admin.storage.from(bucket).remove(arquivos.map((a) => `${id}/${a.name}`));
  }
  const { error } = await admin.rpc("apagar_sessao", { p_usuario: id });
  if (error) return { erro: `Não foi possível apagar: ${error.message}` };
  if (estavaDentro) redirect("/");
  refresh();
}
