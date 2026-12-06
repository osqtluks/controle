"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { clienteAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { somarDias } from "@ct/core";
import { hojeISO } from "@/lib/datas";
import { registrarVenda } from "@/modules/vendas/acoes";
import { familia } from "./dados";
import { aleatorio, CLIENTES_SACOLAO, descricaoSacolao, FORNECEDORES_SACOLAO, SACOLAO, type ItemSacolao } from "./sacolao";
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

/**
 * Enche a sessão de teste ATUAL (vazia) com um sacolão de exemplo: fornecedores, clientes, 45 produtos com lote
 * e ~1 mês de vendas registradas pelo caminho normal (baixa FIFO, custo real, fiado vira conta).
 * Nunca roda na conta real.
 */
export async function preencherSacolao(): Promise<{ erro: string } | { ok: true; produtos: number; vendas: number }> {
  const f = await familia();
  if (!f) return { erro: "Sessão expirada. Entre de novo." };
  if (f.uid === f.dono) return { erro: "Isso só funciona dentro de uma sessão de teste, nunca na conta real." };
  const sb = await createClient();
  const { count } = await sb.from("produtos").select("id", { count: "exact", head: true });
  if (count) return { erro: "Esta sessão já tem produtos. Crie uma sessão nova para o exemplo." };

  const hoje = hojeISO();
  const sorte = aleatorio(20261207);
  const escolher = <T,>(xs: readonly T[]) => xs[Math.floor(sorte() * xs.length)]!;

  // Pessoas.
  const { data: forn, error: e1 } = await sb
    .from("pessoas")
    .insert(FORNECEDORES_SACOLAO.map((nome) => ({ nome, tipo: "fornecedor" })))
    .select("id, nome");
  if (e1 || !forn) return { erro: `Não consegui criar os fornecedores: ${e1?.message}` };
  const { data: clientes, error: e2 } = await sb
    .from("pessoas")
    .insert(CLIENTES_SACOLAO.map((nome) => ({ nome, tipo: "cliente" })))
    .select("id");
  if (e2 || !clientes) return { erro: `Não consegui criar os clientes: ${e2?.message}` };
  const fornDe = (i: ItemSacolao) =>
    forn[i.nome.includes("importad") || i.nome.startsWith("Cereja") || i.nome.startsWith("Kiwi") || i.nome.startsWith("Mirtilo") ? 2 : i.categoria.startsWith("Verduras") ? 1 : 0]!;

  // Primeiro planeja as vendas (para o lote ter o tamanho certo).
  const pesos = SACOLAO.flatMap((it, k) => Array<number>(it.giro).fill(k));
  type Plano = { data: string; cliente: string | null; fiado: boolean; itens: { k: number; g: number }[] };
  const planos: Plano[] = [];
  const vendidoG = SACOLAO.map(() => 0);
  for (let d = 28; d >= 0; d--) {
    const data = somarDias(hoje, -d);
    const fimDeSemana = [0, 6].includes(new Date(`${data}T12:00:00Z`).getUTCDay());
    const n = 1 + Math.floor(sorte() * (fimDeSemana ? 5 : 3));
    for (let v = 0; v < n; v++) {
      const ks = [...new Set(Array.from({ length: 1 + Math.floor(sorte() * 5) }, () => escolher(pesos)))];
      const itens = ks.map((k) => {
        const it = SACOLAO[k]!;
        const g = it.unidadeG ? it.unidadeG * (1 + Math.floor(sorte() * 3)) : it.nome === "Melancia" ? escolher([4000, 6000, 8000]) : escolher([500, 750, 1000, 1500, 2000, 3000]);
        vendidoG[k]! += g;
        return { k, g };
      });
      const cliente = sorte() < 0.6 ? escolher(clientes).id : null;
      planos.push({ data, cliente, fiado: !!cliente && sorte() < 0.18, itens });
    }
  }

  // Produtos e lotes (comprados 30 dias atrás).
  const ids: string[] = [];
  for (const [k, it] of SACOLAO.entries()) {
    const dg = (g: number) => Math.round(g * 100);
    const loteG = Math.max(Math.round(vendidoG[k]! * it.folga), it.unidadeG ?? 1000);
    const L = dg(loteG);
    const faixas = it.unidadeG
      ? [{ min_dg: dg(it.unidadeG), pacote_cents: it.b }]
      : [
          { min_dg: dg(1000), pacote_cents: it.b },
          { min_dg: dg(5000), pacote_cents: Math.round(it.b * 5 * 0.9) },
        ];
    const { data: p, error } = await sb
      .from("produtos")
      .insert({
        nome: it.nome,
        categoria: it.categoria,
        descricao: descricaoSacolao(it),
        faixas,
        fornecedor_id: fornDe(it).id,
        lim_acabou_dg: 0,
        lim_muito_baixo_dg: Math.max(1, Math.round(L * 0.1)),
        lim_acabando_dg: Math.max(2, Math.round(L * 0.25)),
        lim_metade_dg: Math.max(3, Math.round(L * 0.5)),
        lim_cheio_dg: Math.max(4, L),
      })
      .select("id")
      .single();
    if (error || !p) return { erro: `Não consegui criar "${it.nome}": ${error?.message}` };
    ids.push(p.id as string);
    const unidades = it.unidadeG ? loteG / it.unidadeG : loteG / 1000;
    const fo = fornDe(it);
    const prazo = fo.nome !== FORNECEDORES_SACOLAO[0];
    const { error: e3 } = await sb.from("lotes").insert({
      produto_id: p.id,
      fornecedor_id: fo.id,
      data_compra: somarDias(hoje, -30),
      quantidade_dg: L,
      custo_total_cents: Math.round(it.b * 0.55 * unidades),
      pagamento: prazo ? "prazo" : "avista",
      vencimento: prazo ? somarDias(hoje, fo.nome === FORNECEDORES_SACOLAO[1] ? -3 : 10) : null,
      observacoes: "Compra do exemplo de sacolão",
    });
    if (e3) return { erro: `Não consegui lançar o estoque de "${it.nome}": ${e3.message}` };
  }

  // Vendas, da mais antiga para a mais nova (a baixa FIFO segue a ordem).
  let feitas = 0;
  for (const pl of planos) {
    const r = await registrarVenda({
      cliente_id: pl.cliente,
      data: pl.data,
      pagamento: pl.fiado ? "fiado" : "pago",
      vencimento: pl.fiado ? somarDias(pl.data, 7) : null,
      observacoes: "",
      itens: pl.itens.map((i) => ({ produto_id: ids[i.k]!, quantidade: String(i.g), desconto: { tipo: "none", valor: "" } })),
      geral: { modo: "none" },
      chave: crypto.randomUUID(),
      semPromocoes: true,
    });
    if ("erro" in r) return { erro: `Parei na venda ${feitas + 1}: ${r.erro}` };
    feitas++;
  }
  refresh();
  return { ok: true, produtos: SACOLAO.length, vendas: feitas };
}
