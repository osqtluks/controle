"use server";

import { refresh } from "next/cache";
import { avaliarPromocoes, calcularItem, descontoGeral, descontoParaBanco, parseBRL, parseGrams, ratear } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/datas";
import { comprasPorCliente } from "@/modules/pessoas/dados";
import { clientePromo, listarPromocoes, usosPromocoes } from "@/modules/promocoes/dados";
import { contextoPromo, paraCore } from "@/modules/promocoes/tipos";
import { lerDesconto, type DescontoDigitado } from "./tipos";

export interface NovaVenda {
  cliente_id: string | null;
  /** Dia da venda (AAAA-MM-DD). Vazio = agora (ou, ao corrigir, a mesma data/hora da venda antiga). */
  data: string | null;
  /** Corrigir: id da venda que esta substitui (a antiga é cancelada e os pagamentos passam para a nova). */
  corrige?: string | null;
  pagamento: "pago" | "fiado";
  vencimento: string | null;
  /** Fiado aos poucos: o banco monta as parcelas com o total real. Null = paga tudo em `vencimento`. */
  plano?: { intervalo: "semanal" | "quinzenal" | "mensal"; primeiro: string; vezes?: number; por_vez_cents?: number } | null;
  /** Fiado com entrada: parte paga na hora (vira a 1ª parcela, já paga); as parcelas dividem o resto. */
  entrada?: { valor_cents: number; forma: "pix" | "dinheiro" | "cartao" | "transferencia" | "outro" } | null;
  observacoes: string;
  itens: { produto_id: string; quantidade: string; desconto: DescontoDigitado }[];
  /** Desconto da venda toda: código de cupom ou % digitada. */
  geral: { modo: "none" } | { modo: "cupom"; codigo: string } | { modo: "percent"; valor: string };
  /** Por que o desconto geral (ex.: "bônus de indicação"). */
  motivoDesconto?: string | null;
  /** colaborador = custo + margem da pessoa (o banco recalcula pelos lotes). */
  tipo?: "normal" | "colaborador";
  entrega?: { modo: "retirada" | "entrega"; entregador_id: string | null; frete: string } | null;
  /** Mesma chave = mesma venda (evita duplicar em toque duplo ou reenvio). Uma por formulário. */
  chave: string;
  /** Desliga as promoções automáticas nesta venda. */
  semPromocoes?: boolean;
}

export type CupomValido = { id: string; codigo: string; bps: number; restam: number | null };

/** Procura um cupom pelo código e diz se ele vale agora. */
export async function buscarCupom(codigo: string): Promise<CupomValido | { erro: string }> {
  const c = codigo.trim().toUpperCase();
  if (!c) return { erro: "Digite o código." };
  const supabase = await createClient();
  const { data } = await supabase.from("cupons_uso").select("*").eq("codigo", c).maybeSingle();
  if (!data) return { erro: `Cupom ${c} não existe.` };
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  if (!data.ativo) return { erro: `Cupom ${c} está desativado.` };
  if (data.valido_de && hoje < data.valido_de) return { erro: `Cupom ${c} só vale a partir de ${data.valido_de.split("-").reverse().join("/")}.` };
  if (data.valido_ate && hoje > data.valido_ate) return { erro: `Cupom ${c} venceu.` };
  if (data.limite_usos && data.usos >= data.limite_usos) return { erro: `Cupom ${c} já foi usado ${data.usos}x (limite).` };
  return { id: data.id, codigo: data.codigo, bps: data.percentual_bps, restam: data.limite_usos ? data.limite_usos - data.usos : null };
}

/**
 * Registra a venda. Os preços são recalculados aqui a partir da tabela do produto
 * (nunca confiamos no total vindo da tela); o banco baixa o estoque e calcula o custo real.
 */
export async function registrarVenda(v: NovaVenda): Promise<{ id: string; repetida?: number } | { erro: string }> {
  if (!v.itens.length) return { erro: "Adicione pelo menos um produto." };
  const supabase = await createClient();

  const ids = [...new Set(v.itens.map((i) => i.produto_id))];
  const { data: produtos, error: e1 } = await supabase
    .from("produtos")
    .select("id, nome, faixas, categoria")
    .in("id", ids);
  if (e1) return { erro: e1.message };
  const porId = new Map(produtos.map((p) => [p.id as string, p]));

  const itens = [];
  for (const i of v.itens) {
    const p = porId.get(i.produto_id);
    if (!p) return { erro: "Produto não encontrado." };
    const dg = parseGrams(i.quantidade);
    if (!dg || dg <= 0) return { erro: `Quantidade inválida em "${p.nome}". Ex.: 3,5` };
    const desconto = lerDesconto(i.desconto);
    if (!desconto) return { erro: `Desconto inválido em "${p.nome}".` };
    const c = calcularItem(
      dg,
      (p.faixas as { min_dg: number; preco_cents: number; pacote_cents?: number | null }[]).map((f) => ({
        minDg: f.min_dg,
        precoCents: f.preco_cents,
        pacoteCents: f.pacote_cents ?? null,
      })),
      desconto,
    );
    const d = descontoParaBanco(desconto);
    itens.push({
      produto_id: p.id,
      quantidade_dg: dg,
      faixa: String(c.faixaMinDg),
      preco_lista_cents_por_grama: c.precoListaPorGrama,
      desconto_tipo: d.tipo,
      desconto_valor: d.valor,
      subtotal_cents: c.subtotalCents,
      desconto_cents: c.descontoCents,
      total_cents: c.totalCents,
    });
  }

  const especial = v.tipo === "colaborador";

  let frete = 0;
  if (v.entrega?.modo === "entrega" && v.entrega.frete.trim()) {
    const f = parseBRL(v.entrega.frete);
    if (f === null || f < 0) return { erro: "Frete inválido. Ex.: 15,00" };
    frete = f;
  }

  // Promoções automáticas (antes do cupom/% geral). Preço especial não leva promoção.
  const promocoes: { id: string; desconto_cents: number; frete_gratis: boolean }[] = [];
  if (!especial && !v.semPromocoes) {
    const [lista, usos] = await Promise.all([listarPromocoes(), usosPromocoes()]);
    const ativas = lista.filter((x) => x.ativa).map(paraCore);
    if (ativas.length) {
      let cli = null;
      if (v.cliente_id) {
        const [compras, { data: pes }] = await Promise.all([comprasPorCliente(v.cliente_id), supabase.from("pessoas").select("flags").eq("id", v.cliente_id).maybeSingle()]);
        cli = clientePromo(v.cliente_id, compras.get(v.cliente_id) ?? [], (pes?.flags as string[] | null) ?? []);
      }
      const r = avaliarPromocoes(
        ativas,
        itens.map((it, k) => ({
          chave: String(k),
          produtoId: it.produto_id,
          categoria: (porId.get(it.produto_id)?.categoria as string | null) ?? null,
          dg: it.quantidade_dg,
          totalCents: it.total_cents,
          descontoManual: it.desconto_tipo !== "none",
        })),
        contextoPromo(cli, usos, frete),
      );
      itens.forEach((it, k) => {
        const d = r.porItem[String(k)] ?? 0;
        if (!d) return;
        it.total_cents -= d;
        it.desconto_cents += d;
        if (it.desconto_tipo === "none") {
          it.desconto_tipo = "fixed";
          it.desconto_valor = d;
        }
      });
      if (r.freteGratis) frete = 0;
      for (const a of r.aplicadas) promocoes.push({ id: a.id, desconto_cents: a.descontoCents, frete_gratis: a.freteGratis });
    }
  }

  // Desconto geral (cupom ou %) rateado entre os itens.
  let geral: { tipo: "none" | "cupom" | "percent"; bps: number; cupom_id?: string } = { tipo: "none", bps: 0 };
  if (especial) {
    // preço especial não leva desconto
  } else if (v.geral.modo === "cupom") {
    const c = await buscarCupom(v.geral.codigo);
    if ("erro" in c) return { erro: c.erro };
    geral = { tipo: "cupom", bps: c.bps, cupom_id: c.id };
  } else if (v.geral.modo === "percent" && v.geral.valor.trim()) {
    const n = Number(v.geral.valor.replace(",", "."));
    if (!Number.isFinite(n) || n <= 0 || n > 100) return { erro: "Desconto geral inválido (0 a 100%)." };
    geral = { tipo: "percent", bps: Math.round(n * 100) };
  }
  const soma = itens.reduce((s, i) => s + i.total_cents, 0);
  const partes = ratear(itens.map((i) => i.total_cents), descontoGeral(soma, geral.bps));
  const itensComRateio = itens.map((i, k) => ({ ...i, desconto_geral_cents: partes[k] ?? 0 }));

  if (!/^[0-9a-f-]{36}$/i.test(v.chave)) return { erro: "Recarregue a página e tente de novo." };
  if (v.pagamento === "fiado" && v.plano) {
    const pl = v.plano;
    if (!["semanal", "quinzenal", "mensal"].includes(pl.intervalo) || !/^\d{4}-\d{2}-\d{2}$/.test(pl.primeiro)) return { erro: "Plano de pagamento inválido." };
    if (pl.por_vez_cents == null && !(Number.isInteger(pl.vezes) && pl.vezes! >= 1 && pl.vezes! <= 120)) return { erro: "Número de parcelas inválido (1 a 120)." };
    if (pl.por_vez_cents != null && !(Number.isSafeInteger(pl.por_vez_cents) && pl.por_vez_cents > 0)) return { erro: "Valor por vez inválido." };
  }
  const entrada = v.pagamento === "fiado" && !v.corrige && v.entrada && v.entrada.valor_cents > 0 ? v.entrada : null;
  if (entrada) {
    if (!Number.isSafeInteger(entrada.valor_cents)) return { erro: "Entrada inválida." };
    if (!["pix", "dinheiro", "cartao", "transferencia", "outro"].includes(entrada.forma)) return { erro: "Forma da entrada inválida." };
    if (!v.plano && !v.vencimento) return { erro: "Diga quando ele paga o resto." };
  }
  let quando: string | null = null;
  if (v.data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.data)) return { erro: "Data da venda inválida." };
    if (v.data > hojeISO()) return { erro: "A data da venda não pode ser no futuro." };
    // dia passado: meio-dia em São Paulo (hoje = agora)
    quando = v.data === hojeISO() && !v.corrige ? null : `${v.data}T12:00:00-03:00`;
  }
  const p = {
    tipo: especial ? "colaborador" : "normal",
    entrega: v.entrega ? { modo: v.entrega.modo, entregador_id: v.entrega.entregador_id || null, frete_cents: frete } : null,
    cliente_id: v.cliente_id || null,
    data: quando,
    pagamento: v.pagamento,
    vencimento: v.pagamento === "fiado" ? v.vencimento || null : null,
    plano: v.pagamento === "fiado" && v.plano ? v.plano : null,
    entrada,
    observacoes: v.observacoes.trim() || null,
    desconto_geral: geral,
    desconto_motivo: geral.tipo === "percent" ? (v.motivoDesconto ?? null) : null,
    itens: itensComRateio,
    promocoes,
  };
  // Mesma chave de uma venda já registrada = reenvio (toque duplo). Avisa em vez de levar calado para a venda antiga.
  const { data: ja } = await supabase.from("vendas").select("id, numero").eq("chave_envio", v.chave).maybeSingle();
  if (ja && !v.corrige) return { id: ja.id as string, repetida: ja.numero as number };
  const { data, error } = v.corrige
    ? await supabase.rpc("substituir_venda", { p_antiga: v.corrige, p, p_chave: v.chave })
    : await supabase.rpc("registrar_venda_unica", { p_chave: v.chave, p });
  if (error) return { erro: error.message };
  refresh();
  return { id: data as string };
}

/** Cancela a venda (devolve as gramas ao estoque). Retorna o id da exclusão para "Desfazer". */
export async function cancelarVenda(id: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancelar_venda", { p_id: id });
  if (error) throw new Error(error.message);
  refresh();
  return data as string;
}

/** Reativa uma venda cancelada (pelo registro dela no Histórico de exclusões). */
export async function reativarVenda(vendaId: string) {
  const supabase = await createClient();
  const { data: e } = await supabase
    .from("exclusoes")
    .select("id")
    .eq("registro_id", vendaId)
    .eq("tipo", "cancelada")
    .is("restaurado_em", null)
    .order("em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!e) throw new Error("Cancelamento não encontrado.");
  const { error } = await supabase.rpc("restaurar_exclusao", { p_exclusao: e.id });
  if (error) throw new Error(error.message);
  refresh();
}

/**
 * Brinde: tira gramas do estoque (lotes mais antigos) para um cliente, sem valor.
 * Não entra em faturamento nem lucro. Cancela igual a uma venda.
 */
export async function registrarBrinde(b: {
  cliente_id: string;
  observacoes: string;
  itens: { produto_id: string; quantidade: string }[];
}): Promise<{ id: string } | { erro: string }> {
  if (!b.cliente_id) return { erro: "Escolha o cliente." };
  const itens = [];
  for (const i of b.itens) {
    const dg = parseGrams(i.quantidade);
    if (!i.produto_id) return { erro: "Escolha o produto do brinde." };
    if (!dg || dg <= 0) return { erro: "Quantidade inválida. Ex.: 1 ou 0,5" };
    itens.push({ produto_id: i.produto_id, quantidade_dg: dg });
  }
  if (!itens.length) return { erro: "Escolha o produto do brinde." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("registrar_brinde", {
    p: { cliente_id: b.cliente_id, observacoes: b.observacoes.trim() || null, itens },
  });
  if (error) return { erro: error.message };
  refresh();
  return { id: data as string };
}

/** Define/troca para quem foi a venda (a dívida do fiado vai junto). Null = sem cliente. */
export async function definirClienteVenda(vendaId: string, clienteId: string | null): Promise<{ ok: true } | { erro: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("definir_cliente_venda", { p_venda: vendaId, p_cliente: clienteId });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Desfaz uma correção: a venda nova é cancelada e a antiga volta (com os pagamentos dela). */
export async function desfazerCorrecaoVenda(novaId: string): Promise<{ id: string } | { erro: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("desfazer_correcao_venda", { p_nova: novaId });
  if (error) return { erro: error.message };
  refresh();
  return { id: String(data) };
}

/** Data e observações da venda (fica no histórico). */
export async function editarVenda(id: string, e: { data: string; obs: string }): Promise<{ ok: true } | { erro: string }> {
  if (e.data && !/^\d{4}-\d{2}-\d{2}$/.test(e.data)) return { erro: "Data inválida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("editar_venda", { p_venda: id, p_data: e.data || null, p_obs: e.obs.trim().slice(0, 2000) || null });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}
