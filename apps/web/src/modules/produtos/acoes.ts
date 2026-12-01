"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  custoPorGrama,
  ordenarFaixas,
  parseBRL,
  parseGrams,
  validarFaixas,
  validateThresholds,
  type TabelaPreco, faixaPacote } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import type { EstiloMenu, ModeloFaixas } from "./tipos";

export type EstadoForm = { erro?: string; ok?: boolean };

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
export async function atualizarPrecos(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const id = texto(f, "id");
  if (!id) return { erro: "Produto não informado." };
  const precos = lerPrecos(f);
  if ("erro" in precos) return precos;
  const supabase = await createClient();
  const { error } = await supabase.from("produtos").update(precos).eq("id", id);
  if (error) return { erro: `Não foi possível salvar: ${error.message}` };
  refresh();
  return { ok: true };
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

  const linha = {
    nome,
    categoria: texto(f, "categoria"),
    descricao: texto(f, "descricao"),
    observacoes: texto(f, "observacoes"),
    ...precos,
    fornecedor_id: texto(f, "fornecedor_id"),
    lim_acabou_dg: limites.acabou,
    lim_muito_baixo_dg: limites.muitoBaixo,
    lim_acabando_dg: limites.acabando,
    lim_metade_dg: limites.metade,
    lim_cheio_dg: limites.cheio,
  };

  const supabase = await createClient();
  let produtoId = id;
  if (id) {
    const { error } = await supabase.from("produtos").update(linha).eq("id", id);
    if (error) return { erro: `Não foi possível salvar: ${error.message}` };
  } else {
    const { data, error } = await supabase.from("produtos").insert(linha).select("id").single();
    if (error) return { erro: `Não foi possível criar: ${error.message}` };
    produtoId = data.id as string;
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

/** Entrada de estoque (lote). À vista ou a prazo com vencimento. */
export async function darEntrada(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const produtoId = texto(f, "produto_id");
  if (!produtoId) return { erro: "Produto não informado." };

  const qtd = parseGrams(String(f.get("quantidade") ?? ""));
  if (!qtd || qtd <= 0) return { erro: "Quantidade inválida. Ex.: 25 ou 3,5" };

  const custo = parseBRL(String(f.get("custo_total") ?? ""));
  if (custo === null || custo < 0) return { erro: "Valor pago inválido. Ex.: 350,00" };

  const pagamento = f.get("pagamento") === "prazo" ? "prazo" : "avista";
  const vencimento = texto(f, "vencimento");
  if (pagamento === "prazo" && !vencimento) return { erro: "Compra a prazo precisa de data de vencimento." };

  const supabase = await createClient();
  const { error } = await supabase.from("lotes").insert({
    produto_id: produtoId,
    fornecedor_id: texto(f, "fornecedor_id"),
    data_compra: texto(f, "data_compra") ?? undefined,
    quantidade_dg: qtd,
    custo_total_cents: custo,
    pagamento,
    vencimento: pagamento === "prazo" ? vencimento : null,
    observacoes: texto(f, "observacoes"),
  });
  if (error) return { erro: `Não foi possível registrar a entrada: ${error.message}` };

  // O "pago por grama" do produto passa a ser o desta última compra.
  const porGrama = custoPorGrama(custo, qtd);
  if (porGrama !== null)
    await supabase.from("produtos").update({ custo_ref_cents_por_grama: porGrama }).eq("id", produtoId);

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
