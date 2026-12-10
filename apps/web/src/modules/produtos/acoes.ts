"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  custoPorGrama,
  ordenarFaixas,
  parseBRL,
  parseGrams,
  priceFor,
  validarFaixas,
  validateThresholds,
  type TabelaPreco, faixaPacote } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import { criarPessoaRapida } from "@/modules/pessoas/acoes";
import type { EstiloMenu, ModeloFaixas } from "./tipos";

export type EstadoForm = { erro?: string; ok?: boolean; aviso?: string };

const texto = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v || null;
};

async function enviarFoto(foto: File, produtoId: string): Promise<string> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) throw new Error("Sessão expirada. Entre de novo.");
  const ext = foto.type === "image/png" ? "png" : foto.type === "image/webp" ? "webp" : "jpg";
  const path = `${uid}/${produtoId}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("produtos").upload(path, foto, { contentType: foto.type });
  if (error) throw new Error(`Falha ao enviar a foto: ${error.message}`);
  return path;
}

/** Lê "pago por grama" (opcional) e as faixas de venda (JSON [{g, preco}] do formulário). */
function lerPrecos(f: FormData) {
  const custoTxt = String(f.get("custo_ref") ?? "").trim();
  const custo = custoTxt ? parseBRL(custoTxt) : null;
  if (custoTxt && (custo === null || custo < 0)) return { erro: "Preço pago por grama inválido. Ex.: 9,80" };
  if (custo === 0) return { erro: "Pago por grama não pode ser R$ 0. Se não sabe agora, deixe vazio." };

  let brutas: { g: string; preco: string; pacote?: boolean }[];
  try {
    brutas = JSON.parse(String(f.get("faixas") ?? "[]"));
  } catch {
    return { erro: "Faixas inválidas." };
  }
  const faixas: TabelaPreco = [];
  for (const [i, b] of brutas.entries()) {
    // Faixa sem preço é ignorada (o padrão traz 6, mas dá para preencher só algumas).
    if (!String(b.preco ?? "").trim() && !(i === brutas.length - 1 && faixas.length === 0)) continue;
    const dg = parseGrams(String(b.g ?? ""));
    const preco = parseBRL(String(b.preco ?? ""));
    if (!dg) return { erro: `Quantidade de faixa inválida: "${b.g}". Ex.: 3 ou 2,5` };
    if (preco === null || preco < 0) return { erro: `Preço inválido na faixa de ${b.g} g.` };
    faixas.push(b.pacote ? faixaPacote(dg, preco) : { minDg: dg, precoCents: preco });
  }
  const erroFaixas = validarFaixas(faixas);
  if (erroFaixas) return { erro: erroFaixas };
  return {
    custo_ref_cents_por_grama: custo,
    faixas: ordenarFaixas(faixas).map((x) =>
      x.pacoteCents != null ? { min_dg: x.minDg, preco_cents: x.precoCents, pacote_cents: x.pacoteCents } : { min_dg: x.minDg, preco_cents: x.precoCents },
    ),
  };
}

/** Ajuste rápido só dos preços, direto na tela do produto. */
/** Fornecedor escolhido, ou o nome digitado em "+ Novo fornecedor…" sem clicar em Criar (cadastra agora). */
async function fornecedorDoForm(f: FormData): Promise<string | null | { erro: string }> {
  const id = texto(f, "fornecedor_id");
  if (id) return id;
  const nome = texto(f, "fornecedor_id_novo");
  if (!nome) return null;
  const r = await criarPessoaRapida(nome, "fornecedor");
  return "erro" in r ? r : r.id;
}

export async function atualizarPrecos(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const id = texto(f, "id");
  if (!id) return { erro: "Produto não informado." };
  const precos = lerPrecos(f);
  if ("erro" in precos) return precos;
  const supabase = await createClient();
  const { custo_ref_cents_por_grama, ...resto } = precos;
  const { error } = await supabase.from("produtos").update(resto).eq("id", id);
  if (error) return { erro: `Não foi possível salvar: ${error.message}` };
  const r = await definirCustoRef(supabase, id, custo_ref_cents_por_grama, lerVendasDias(f));
  refresh();
  return "erro" in r ? r : { ok: true, aviso: r.aviso };
}

/** Quais vendas já feitas recebem o custo novo: null = todas, 0 = nenhuma, N = últimos N dias. */
function lerVendasDias(f: FormData | string): number | null {
  const v = typeof f === "string" ? f : String(f.get("recalcular_vendas") ?? "todas");
  if (v === "nenhuma") return 0;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * Grava o "Pago por grama" e corrige o custo das entradas com estoque que estavam no valor antigo
 * ou em R$ 0 (a venda usa o custo do lote; sem isso o lucro continuava errado).
 */
async function definirCustoRef(
  supabase: Awaited<ReturnType<typeof createClient>>,
  produtoId: string,
  custo: number | null,
  vendasDias: number | null,
): Promise<{ aviso?: string } | { erro: string }> {
  const { data, error } = await supabase.rpc("definir_custo_ref", { p_produto: produtoId, p_custo: custo, p_vendas_dias: vendasDias });
  if (error) return { erro: `Não foi possível salvar o valor pago: ${error.message}` };
  const r = data as { corrigidas: number; a_prazo: number };
  const partes: string[] = [];
  const quais = vendasDias === null ? "todas as vendas que já saíram delas" : vendasDias === 0 ? "vendas já feitas ficaram como estavam" : `vendas dos últimos ${vendasDias} dias recalculadas`;
  if (r.corrigidas > 0) partes.push(`Custo corrigido em ${r.corrigidas} entrada${r.corrigidas > 1 ? "s" : ""} com estoque (${quais}${vendasDias === null ? " recalculadas" : ""}).`);
  if (r.a_prazo > 0) partes.push(`${r.a_prazo} entrada${r.a_prazo > 1 ? "s" : ""} a prazo não ${r.a_prazo > 1 ? "foram mudadas" : "foi mudada"} (tem conta a pagar ligada).`);
  return { aviso: partes.join(" ") || undefined };
}

/** Cria (sem `id`) ou edita (com `id`) um produto. */
export async function salvarProduto(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const id = texto(f, "id");
  const nome = texto(f, "nome");
  if (!nome) return { erro: "Dê um nome ao produto." };

  const precos = lerPrecos(f);
  if ("erro" in precos) return precos;

  const g = (k: string) => parseGrams(String(f.get(k) ?? ""));
  const lim = {
    acabou: g("lim_acabou"),
    muitoBaixo: g("lim_muito_baixo"),
    acabando: g("lim_acabando"),
    metade: g("lim_metade"),
    cheio: g("lim_cheio"),
  };
  if (Object.values(lim).some((v) => v === null)) return { erro: "Preencha os 5 níveis em gramas (ex.: 2,5)." };
  const limites = lim as { [K in keyof typeof lim]: number };
  const erroLim = validateThresholds(limites);
  if (erroLim) return { erro: `Níveis de estoque: ${erroLim}.` };

  const forn = await fornecedorDoForm(f);
  if (forn && typeof forn === "object") return forn;
  const linha = {
    nome,
    categoria: texto(f, "categoria"),
    descricao: texto(f, "descricao"),
    observacoes: texto(f, "observacoes"),
    ...precos,
    fornecedor_id: forn,
    lim_acabou_dg: limites.acabou,
    lim_muito_baixo_dg: limites.muitoBaixo,
    lim_acabando_dg: limites.acabando,
    lim_metade_dg: limites.metade,
    lim_cheio_dg: limites.cheio,
  };

  // Estoque inicial (só no cadastro): chegou, tem agora e quanto pagou.
  let inicial: { chegou: number; tem: number | null; custo: number; producao: boolean } | null = null;
  if (!id && String(f.get("estoque_chegou") ?? "").trim()) {
    const chegou = parseGrams(String(f.get("estoque_chegou")));
    if (!chegou || chegou <= 0) return { erro: "Estoque inicial: quanto chegou é inválido. Ex.: 100 ou 71,38" };
    const tem = lerTemAgora(f, chegou, "estoque_tem");
    if ("erro" in tem) return { erro: `Estoque inicial: ${tem.erro}` };
    const totalTxt = String(f.get("estoque_total") ?? "").trim();
    // Custo 0 só se for digitado de propósito no "Total pago" (ex.: ganhou); "Pago por grama" vazio ou 0 não vale.
    const producao = f.get("estoque_producao") === "1";
    const custo = totalTxt ? parseBRL(totalTxt) : precos.custo_ref_cents_por_grama ? priceFor(chegou, precos.custo_ref_cents_por_grama) : producao ? 0 : null;
    if (custo === null || custo < 0) return { erro: "Estoque inicial: diga quanto pagou (\"Total pago\" ou o \"Pago por grama\"). Se é produção própria, marque a opção." };
    if (custo === 0 && !producao) return { erro: `Estoque inicial: ${"Valor pago R$ 0 não é aceito: toda mercadoria tem custo, e sem ele o lucro sai errado. Se é produção própria, marque “Produção própria”."}` };
    inicial = { chegou, tem: tem.tem, custo, producao };
  }

  const supabase = await createClient();
  let produtoId = id;
  if (id) {
    const { custo_ref_cents_por_grama, ...semCusto } = linha;
    const { error } = await supabase.from("produtos").update(semCusto).eq("id", id);
    if (error) return { erro: `Não foi possível salvar: ${error.message}` };
    const r = await definirCustoRef(supabase, id, custo_ref_cents_por_grama, lerVendasDias(f));
    if ("erro" in r) return r;
  } else {
    const { data, error } = await supabase.from("produtos").insert(linha).select("id").single();
    if (error) return { erro: `Não foi possível criar: ${error.message}` };
    produtoId = data.id as string;
    if (inicial) {
      const erro = await criarLote(
        supabase,
        {
          produto_id: produtoId,
          fornecedor_id: linha.fornecedor_id,
          quantidade_dg: inicial.chegou,
          custo_total_cents: inicial.custo,
          producao_propria: inicial.producao,
          pagamento: "avista",
          vencimento: null,
          observacoes: "estoque inicial (cadastro do produto)",
        },
        inicial.tem,
      );
      if (erro) return { erro: `Produto criado, mas: ${erro}` };
    }
  }

  const foto = f.get("foto");
  if (foto instanceof File && foto.size > 0 && produtoId) {
    try {
      const path = await enviarFoto(foto, produtoId);
      await supabase.from("produtos").update({ foto_path: path }).eq("id", produtoId);
    } catch (e) {
      return { erro: (e as Error).message };
    }
  }

  redirect(`/produtos/${produtoId}`);
}

/** Manda para a Lixeira (some das telas, mas dá para restaurar) ou restaura. Registra em Exclusões. */
export async function moverParaLixeira(id: string, naLixeira: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("definir_lixeira", { p_id: id, p_na_lixeira: naLixeira });
  if (error) throw new Error(error.message);
  refresh();
}

/**
 * Excluir de vez: guarda uma cópia completa em Exclusões e apaga.
 * Retorna o id da exclusão (para "Desfazer"). A foto fica guardada para a restauração.
 */
export async function excluirDeVez(id: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("excluir_produto_definitivo", { p_id: id });
  if (error) throw new Error(`Não foi possível excluir: ${error.message}`);
  refresh();
  return data as string;
}

/** "Voltar a esse estado": desfaz uma exclusão (Lixeira ou definitiva). */
export async function restaurarExclusao(exclusaoId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("restaurar_exclusao", { p_exclusao: exclusaoId });
  if (error) throw new Error(error.message);
  refresh();
}

/**
 * Cria o lote e, se "tem agora" for menor que o que chegou, registra a diferença como ajuste
 * (saiu antes de lançar no sistema). Nada é apagado: o lote guarda o que chegou e o custo cheio.
 */
async function criarLote(
  supabase: Awaited<ReturnType<typeof createClient>>,
  l: { produto_id: string; fornecedor_id: string | null; data_compra?: string; quantidade_dg: number; custo_total_cents: number; producao_propria?: boolean; pagamento: "avista" | "prazo"; vencimento: string | null; observacoes: string | null },
  temAgora: number | null,
): Promise<string | null> {
  const { data, error } = await supabase.from("lotes").insert(l).select("id").single();
  if (error) return `Não foi possível registrar a entrada: ${error.message}`;
  if (temAgora !== null && temAgora < l.quantidade_dg) {
    const { error: e2 } = await supabase.rpc("ajustar_lote", { p_lote: data.id, p_restante: temAgora, p_motivo: "já tinha saído antes de lançar" });
    if (e2) return `Entrada registrada, mas não consegui ajustar o que tem agora: ${e2.message}`;
  }
  const porGrama = custoPorGrama(l.custo_total_cents, l.quantidade_dg);
  if (porGrama) await supabase.from("produtos").update({ custo_ref_cents_por_grama: porGrama }).eq("id", l.produto_id);
  return null;
}

/** "Tem agora" opcional: vazio = tudo o que chegou. */
function lerTemAgora(f: FormData, chegou: number, campo = "tem_agora"): { tem: number | null } | { erro: string } {
  const t = String(f.get(campo) ?? "").trim();
  if (!t) return { tem: null };
  const tem = parseGrams(t);
  if (tem === null) return { erro: "\"Tem agora\" inválido. Ex.: 71,38" };
  if (tem > chegou) return { erro: "\"Tem agora\" não pode ser mais do que chegou." };
  return { tem };
}

/** Conferi na balança: "desse produto tenho X g" (ajusta a diferença, sem apagar nada). */
export async function conferirEstoque(produtoId: string, texto: string): Promise<{ ok: true; diferenca: number } | { erro: string }> {
  const total = parseGrams(texto.trim());
  if (total === null) return { erro: "Quantidade inválida. Ex.: 71,38" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ajustar_estoque", { p_produto: produtoId, p_total: total, p_motivo: "conferência na balança" });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true, diferenca: Number(data) };
}

/** Entrada de estoque (lote). À vista ou a prazo com vencimento. */
export async function darEntrada(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const produtoId = texto(f, "produto_id");
  if (!produtoId) return { erro: "Produto não informado." };

  const qtd = parseGrams(String(f.get("quantidade") ?? ""));
  if (!qtd || qtd <= 0) return { erro: "Quantidade inválida. Ex.: 25 ou 3,5" };

  const custo = parseBRL(String(f.get("custo_total") ?? ""));
  if (custo === null || custo < 0) return { erro: "Valor pago inválido. Ex.: 350,00" };
  const producao = f.get("producao_propria") === "1";
  if (custo === 0 && !producao) return { erro: "Valor pago R$ 0 não é aceito: toda mercadoria tem custo, e sem ele o lucro sai errado. Se é produção própria, marque “Produção própria”." };

  const pagamento = f.get("pagamento") === "prazo" ? "prazo" : "avista";
  const vencimento = texto(f, "vencimento");
  if (pagamento === "prazo" && !vencimento) return { erro: "Compra a prazo precisa de data de vencimento." };

  const tem = lerTemAgora(f, qtd);
  if ("erro" in tem) return tem;
  const forn = await fornecedorDoForm(f);
  if (forn && typeof forn === "object") return forn;

  const supabase = await createClient();
  const erro = await criarLote(
    supabase,
    {
      produto_id: produtoId,
      fornecedor_id: forn,
      data_compra: texto(f, "data_compra") ?? undefined,
      quantidade_dg: qtd,
      custo_total_cents: custo,
      producao_propria: producao,
      pagamento,
      vencimento: pagamento === "prazo" ? vencimento : null,
      observacoes: texto(f, "observacoes"),
    },
    tem.tem,
  );
  if (erro) return { erro };

  refresh();
  return { ok: true };
}

/** Troca o fornecedor principal do produto (não mexe no estoque). */
export async function definirFornecedorProduto(produtoId: string, fornecedorId: string | null) {
  const supabase = await createClient();
  const { error } = await supabase.from("produtos").update({ fornecedor_id: fornecedorId }).eq("id", produtoId);
  if (error) throw new Error(`Não foi possível trocar o fornecedor: ${error.message}`);
  refresh();
}

/** Corrige o fornecedor de uma entrada já feita (quantidade e valor continuam travados). */
export async function definirFornecedorLote(loteId: string, fornecedorId: string | null) {
  const supabase = await createClient();
  const { error } = await supabase.from("lotes").update({ fornecedor_id: fornecedorId }).eq("id", loteId);
  if (error) throw new Error(`Não foi possível trocar o fornecedor: ${error.message}`);
  refresh();
}

// ── Modelos de faixas ("Tabela premium") ──

export async function listarModelos(): Promise<ModeloFaixas[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("modelos_faixas").select("id, nome, faixas").order("nome");
  return (data ?? []) as ModeloFaixas[];
}

/** Salva as faixas (com preços) como modelo. `faixasJson` é o mesmo JSON [{g, preco}] do formulário. */
export async function salvarModelo(nome: string, faixasJson: string): Promise<ModeloFaixas | { erro: string }> {
  const n = nome.trim();
  if (!n) return { erro: "Dê um nome ao modelo." };
  const fd = new FormData();
  fd.set("faixas", faixasJson);
  const r = lerPrecos(fd);
  if ("erro" in r) return { erro: r.erro! };
  const supabase = await createClient();
  const { data, error } = await supabase.from("modelos_faixas").insert({ nome: n, faixas: r.faixas }).select("id, nome, faixas").single();
  if (error) return { erro: error.message };
  return data as ModeloFaixas;
}

export async function excluirModelo(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("modelos_faixas").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** "Desfazer" da exclusão de modelo. */
export async function recriarModelo(m: ModeloFaixas) {
  const supabase = await createClient();
  const { error } = await supabase.from("modelos_faixas").insert({ id: m.id, nome: m.nome, faixas: m.faixas });
  if (error) throw new Error(error.message);
}

// ── Aparência no Menu ──

export async function atualizarMenuProduto(
  id: string,
  dados: {
    menu_estilo?: EstiloMenu;
    menu_destaque_dg?: number | null;
    menu_selo?: string | null;
    menu_descricao_id?: string | null;
    menu_sem_descricao?: boolean;
    menu_cor?: string | null;
    menu_foto_destaque?: boolean;
    menu_efeito?: "nenhum" | "espectral";
  },
) {
  // Só os campos conhecidos, com tipo conferido (nunca o objeto do cliente inteiro).
  const limpo: Record<string, unknown> = {};
  if (dados.menu_estilo !== undefined) {
    if (!["simples", "top", "premium"].includes(dados.menu_estilo)) throw new Error("Estilo inválido.");
    limpo.menu_estilo = dados.menu_estilo;
  }
  if (dados.menu_destaque_dg !== undefined) limpo.menu_destaque_dg = dados.menu_destaque_dg === null ? null : Math.round(Number(dados.menu_destaque_dg));
  if (dados.menu_selo !== undefined) limpo.menu_selo = dados.menu_selo === null ? null : String(dados.menu_selo).slice(0, 40);
  if (dados.menu_descricao_id !== undefined) limpo.menu_descricao_id = dados.menu_descricao_id;
  if (dados.menu_sem_descricao !== undefined) limpo.menu_sem_descricao = dados.menu_sem_descricao === true;
  if (dados.menu_cor !== undefined) {
    if (dados.menu_cor !== null && !/^#[0-9a-f]{6}(,#[0-9a-f]{6}){0,2}$/.test(dados.menu_cor)) throw new Error("Cor inválida.");
    limpo.menu_cor = dados.menu_cor;
  }
  if (dados.menu_foto_destaque !== undefined) limpo.menu_foto_destaque = dados.menu_foto_destaque === true;
  if (dados.menu_efeito !== undefined) {
    if (!["nenhum", "espectral"].includes(dados.menu_efeito)) throw new Error("Efeito inválido.");
    limpo.menu_efeito = dados.menu_efeito;
  }
  const supabase = await createClient();
  const { error } = await supabase.from("produtos").update(limpo).eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

// ── Trocar foto (com Desfazer: a foto antiga continua guardada) ──

export async function trocarFoto(produtoId: string, fd: FormData): Promise<{ antigo: string | null } | { erro: string }> {
  const foto = fd.get("foto");
  if (!(foto instanceof File) || !foto.size) return { erro: "Escolha uma foto." };
  if (foto.size > 8 * 1024 * 1024) return { erro: "Foto grande demais (máx. 8 MB)." };
  const supabase = await createClient();
  const { data: atual, error: e1 } = await supabase.from("produtos").select("foto_path").eq("id", produtoId).maybeSingle();
  if (e1 || !atual) return { erro: "Produto não encontrado." };
  try {
    const path = await enviarFoto(foto, produtoId);
    const { error } = await supabase.from("produtos").update({ foto_path: path }).eq("id", produtoId);
    if (error) return { erro: error.message };
  } catch (e) {
    return { erro: (e as Error).message };
  }
  refresh();
  return { antigo: (atual.foto_path as string | null) ?? null };
}

/** Desfazer a troca: volta para a foto anterior (ou para sem foto). */
export async function voltarFoto(produtoId: string, path: string | null) {
  const supabase = await createClient();
  const { error } = await supabase.from("produtos").update({ foto_path: path }).eq("id", produtoId);
  if (error) throw new Error(error.message);
  refresh();
}

/** Corrigir quanto pagou e a data de uma entrada; o custo do que já saiu (vendas, consumo) é recalculado. */
export async function corrigirEntrada(loteId: string, totalTxt: string, data: string, vendas = "todas"): Promise<{ ok: true } | { erro: string }> {
  const total = parseBRL(totalTxt.trim());
  if (total === null || total < 0) return { erro: "Valor pago inválido. Ex.: 2.500,00" };
  if (total === 0) {
    const sb = await createClient();
    const { data: l } = await sb.from("lotes").select("producao_propria").eq("id", loteId).maybeSingle();
    if (!l?.producao_propria) return { erro: "Valor pago R$ 0 não é aceito: toda mercadoria tem custo, e sem ele o lucro sai errado." };
  }
  if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Data inválida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("corrigir_entrada", { p_lote: loteId, p_custo_total: total, p_data: data || null, p_vendas_dias: lerVendasDias(vendas) });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}
