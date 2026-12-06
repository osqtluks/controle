"use server";

import { refresh } from "next/cache";
import { parseBRL, parseGrams } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import type { ModoEntrega } from "./tipos";

type Resultado = { ok: true } | { erro: string };

function centavos(t: string, oque: string): number | { erro: string } {
  if (!t.trim()) return 0;
  const c = parseBRL(t);
  return c === null || c < 0 ? { erro: `${oque} inválido. Ex.: 15,00` } : c;
}

/** Muda retirada/entrega, quem entrega e o frete de uma venda. */
export async function definirEntrega(
  vendaId: string,
  d: { modo: ModoEntrega | "nenhuma"; entregador_id: string | null; frete: string },
): Promise<Resultado> {
  const frete = centavos(d.frete, "Frete");
  if (typeof frete !== "number") return frete;
  const supabase = await createClient();
  const { error } = await supabase.rpc("definir_entrega", {
    p_venda: vendaId,
    p: { modo: d.modo, entregador_id: d.entregador_id || null, frete_cents: frete },
  });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export interface DadosConfirmacao {
  feita_em: string; // ISO
  nota: number | null;
  detalhes: string;
  custo: string;
  pago: boolean;
  forma: string;
  frete: string | null;
}

export async function confirmarEntrega(id: string, d: DadosConfirmacao): Promise<Resultado> {
  const custo = centavos(d.custo, "Valor do entregador");
  if (typeof custo !== "number") return custo;
  const p: Record<string, unknown> = {
    feita_em: d.feita_em,
    nota: d.nota,
    detalhes: d.detalhes.slice(0, 1000),
    custo_cents: custo,
    pago: d.pago,
    forma: d.forma,
  };
  if (d.frete !== null) {
    const f = centavos(d.frete, "Frete");
    if (typeof f !== "number") return f;
    p.frete_cents = f;
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirmar_entrega", { p_id: id, p });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function desfazerEntrega(id: string): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("desfazer_entrega", { p_id: id });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Descartar o aviso: fica como entregue por mim (ou retirado), agora. Dá para desfazer. */
export async function descartarAviso(id: string): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("descartar_aviso_entrega", { p_id: id });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function adiarAviso(id: string, minutos: number): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("adiar_aviso_entrega", { p_id: id, p_minutos: minutos });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** "Quitei": paga o que falta da conta dessa entrega. */
export async function quitarEntrega(contaId: string, valorCents: number, forma: string): Promise<Resultado> {
  const supabase = await createClient();
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const { error } = await supabase.rpc("registrar_pagamento", {
    p_conta: contaId,
    p_valor: valorCents,
    p_data: hoje,
    p_forma: forma,
    p_obs: "quitado em Entregas",
  });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Pagamento em dinheiro ao entregador: abate das entregas mais antigas; sobra vira crédito. */
export async function pagarEntregador(entregadorId: string, valor: string, forma: string, data: string): Promise<Resultado> {
  const v = parseBRL(valor);
  if (v === null || v <= 0) return { erro: "Valor inválido. Ex.: 50,00" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("pagar_entregador", {
    p_entregador: entregadorId,
    p_valor: v,
    p_data: data,
    p_forma: forma,
    p_venda: null,
    p_obs: "pagamento ao entregador",
  });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/**
 * Pagamento em produto: sai do estoque como venda especial (custo + margem do entregador),
 * e o valor abate a dívida das entregas; o que sobrar vira crédito.
 */
export async function pagarEmProduto(
  entregadorId: string,
  itens: { produto_id: string; quantidade: string }[],
  obs: string,
): Promise<{ id: string } | { erro: string }> {
  const lista = [];
  for (const i of itens) {
    const dg = parseGrams(i.quantidade);
    if (!i.produto_id) return { erro: "Escolha o produto." };
    if (!dg || dg <= 0) return { erro: "Quantidade inválida. Ex.: 3,5" };
    lista.push({
      produto_id: i.produto_id,
      quantidade_dg: dg,
      faixa: "pagamento_entrega",
      preco_lista_cents_por_grama: 0,
      desconto_tipo: "none",
      desconto_valor: 0,
      subtotal_cents: 0,
      desconto_cents: 0,
      total_cents: 0,
      desconto_geral_cents: 0,
    });
  }
  if (!lista.length) return { erro: "Escolha pelo menos um produto." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("registrar_venda", {
    p: {
      tipo: "pagamento_entrega",
      cliente_id: entregadorId,
      pagamento: "pago",
      observacoes: obs.trim() || "Pagamento de entregas em produto",
      desconto_geral: { tipo: "none", bps: 0 },
      itens: lista,
    },
  });
  if (error) return { erro: error.message };
  refresh();
  return { id: data as string };
}

// ── Avisos push ──

export async function inscreverPush(sub: { endpoint: string; p256dh: string; auth: string; aparelho: string }): Promise<Resultado> {
  const supabase = await createClient();
  await supabase.from("push_inscricoes").delete().eq("endpoint", sub.endpoint);
  const { error } = await supabase.from("push_inscricoes").insert({
    endpoint: sub.endpoint,
    p256dh: sub.p256dh,
    auth: sub.auth,
    aparelho: sub.aparelho.slice(0, 120),
  });
  if (error) return { erro: error.message };
  return { ok: true };
}

export async function removerPush(endpoint: string): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.from("push_inscricoes").delete().eq("endpoint", endpoint);
  if (error) return { erro: error.message };
  return { ok: true };
}
