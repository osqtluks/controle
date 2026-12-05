"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { HorarioEntrega } from "./tipos";

export type EstadoPessoa = { erro?: string; ok?: boolean; id?: string };

const texto = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max) || null;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Lê o formulário de pessoa (cadastro e edição usam o mesmo). */
function lerPessoa(f: FormData) {
  const nome = String(f.get("nome") ?? "").trim();
  if (!nome) return { erro: "Informe o nome." };
  const tipo = String(f.get("tipo") ?? "cliente");
  if (!["cliente", "fornecedor", "ambos"].includes(tipo)) return { erro: "Tipo inválido." };

  let horarios: HorarioEntrega[] = [];
  try {
    const bruto = JSON.parse(String(f.get("horarios_entrega") || "[]")) as HorarioEntrega[];
    horarios = bruto
      .map((h) => ({ dias: [...new Set(h.dias.map(Number))].filter((d) => d >= 0 && d <= 6).sort(), de: h.de, ate: h.ate }))
      .filter((h) => h.dias.length);
  } catch {
    return { erro: "Horários de entrega inválidos." };
  }
  if (horarios.some((h) => !HORA.test(h.de) || !HORA.test(h.ate))) return { erro: "Horário inválido (use 18:00)." };
  if (horarios.some((h) => h.de >= h.ate)) return { erro: "No horário de entrega, o início tem que ser antes do fim." };

  const indicado_por = texto(f, "indicado_por", 40);
  const flags = f.getAll("flags").map(String).filter((x) => x === "colaborador" || x === "entregador");
  const margem = (k: string) => {
    const t = String(f.get(k) ?? "").trim().replace(",", ".");
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) : NaN;
  };
  const mc = margem("margem_colaborador");
  const me = margem("margem_entregador");
  if (Number.isNaN(mc) || Number.isNaN(me)) return { erro: "Margem inválida (0 a 100%)." };
  return {
    dados: {
      nome: nome.slice(0, 120),
      tipo,
      apelido: texto(f, "apelido", 60),
      telefone: texto(f, "telefone", 40),
      observacoes: texto(f, "observacoes", 2000),
      endereco: texto(f, "endereco", 300),
      referencia: texto(f, "referencia", 200),
      horarios_entrega: horarios,
      aniversario: texto(f, "aniversario", 10),
      indicado_por,
      indicado_em: indicado_por ? texto(f, "indicado_em", 10) : null,
      flags,
      margem_colaborador_bps: flags.includes("colaborador") ? mc : null,
      margem_entregador_bps: flags.includes("entregador") ? me : null,
    },
  };
}

export async function criarPessoa(_: EstadoPessoa, f: FormData): Promise<EstadoPessoa> {
  const r = lerPessoa(f);
  if ("erro" in r) return { erro: r.erro };
  const supabase = await createClient();
  const { data, error } = await supabase.from("pessoas").insert(r.dados).select("id").single();
  if (error) return { erro: `Não foi possível salvar: ${error.message}` };
  refresh();
  return { ok: true, id: data.id };
}

export async function editarPessoa(_: EstadoPessoa, f: FormData): Promise<EstadoPessoa> {
  const id = String(f.get("id") ?? "");
  const r = lerPessoa(f);
  if ("erro" in r) return { erro: r.erro };
  if (r.dados.indicado_por === id) return { erro: "A pessoa não pode ter indicado a si mesma." };
  const supabase = await createClient();
  const { error } = await supabase.from("pessoas").update(r.dados).eq("id", id);
  if (error) return { erro: `Não foi possível salvar: ${error.message}` };
  refresh();
  return { ok: true, id };
}

/** Cadastro rápido de pessoa (só o nome), usado nos seletores. */
export async function criarPessoaRapida(
  nome: string,
  tipo: "cliente" | "fornecedor" = "fornecedor",
): Promise<{ id: string; nome: string } | { erro: string }> {
  const n = nome.trim().replace(/\s+/g, " ").slice(0, 120);
  if (!n) return { erro: "Informe o nome." };
  const supabase = await createClient();
  // Já existe alguém com esse nome (e não excluído)? Usa essa pessoa em vez de duplicar.
  const { data: existente } = await supabase
    .from("pessoas")
    .select("id, nome")
    .ilike("nome", n.replace(/[\\%_]/g, (c) => `\\${c}`))
    .is("excluida_em", null)
    .limit(1)
    .maybeSingle();
  if (existente) return existente as { id: string; nome: string };
  const { data, error } = await supabase
    .from("pessoas")
    .insert({ nome: n, tipo })
    .select("id, nome")
    .single();
  if (error) return { erro: `Não foi possível cadastrar: ${error.message}` };
  return data as { id: string; nome: string };
}

// ── Anotações ("me deu um presente", "me ajudou com X") ──

export interface Anotacao {
  id: string;
  pessoa_id: string;
  tipo: string;
  texto: string;
  em: string;
}

export async function criarAnotacao(pessoaId: string, tipo: string, texto: string, em: string): Promise<{ ok: true } | { erro: string }> {
  const t = texto.trim();
  if (!t) return { erro: "Escreva o que rolou." };
  if (t.length > 1000) return { erro: "No máximo 1000 letras." };
  const supabase = await createClient();
  const { error } = await supabase.from("pessoa_anotacoes").insert({ pessoa_id: pessoaId, tipo, texto: t, em: em || new Date().toISOString() });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Apaga a anotação; o "Desfazer" recria igual com recriarAnotacao. */
export async function excluirAnotacao(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("pessoa_anotacoes").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function recriarAnotacao(a: Anotacao) {
  const supabase = await createClient();
  const { error } = await supabase.from("pessoa_anotacoes").insert(a);
  if (error) throw new Error(error.message);
  refresh();
}

// ── Arquivar ("dar um gelo") e excluir ──

/** Arquiva (some das listas e seletores) ou desarquiva. */
export async function arquivarPessoa(id: string, arquivar: boolean): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pessoas")
    .update({ arquivada: arquivar, updated_at: new Date().toISOString() })
    .eq("id", id)
    .is("excluida_em", null)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("Pessoa não encontrada (ou já excluída).");
  refresh();
}

/** Exclui (some de tudo; vendas e contas antigas não mudam). Retorna o id da exclusão para "Desfazer". */
export async function excluirPessoa(id: string): Promise<{ exclusao: string } | { erro: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("excluir_pessoa", { p_id: id });
  if (error) return { erro: error.message };
  refresh();
  return { exclusao: data as string };
}

export async function desfazerExclusaoPessoa(exclusao: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("restaurar_exclusao", { p_exclusao: exclusao });
  if (error) throw new Error(error.message);
  refresh();
}
