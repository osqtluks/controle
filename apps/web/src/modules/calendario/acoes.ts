"use server";

import { refresh } from "next/cache";
import { ocorrencias, somarDias, type Repeticao } from "@ct/core";
import { createClient } from "@/lib/supabase/server";

type Resultado = { ok: true } | { erro: string };

export interface DadosLembrete {
  titulo: string;
  detalhes: string;
  data: string; // YYYY-MM-DD
  hora: string; // "" = dia todo
  repetir: Repeticao;
  avisar_antes_min: number;
  pessoa_id: string | null;
}

const REPETICOES: Repeticao[] = ["nao", "diario", "semanal", "mensal", "anual"];

function validar(d: DadosLembrete) {
  const titulo = d.titulo.trim();
  if (!titulo) return { erro: "Escreva o lembrete." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data)) return { erro: "Escolha a data." };
  if (d.hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora)) return { erro: "Hora inválida." };
  if (!REPETICOES.includes(d.repetir)) return { erro: "Repetição inválida." };
  return {
    linha: {
      titulo: titulo.slice(0, 120),
      detalhes: d.detalhes.trim().slice(0, 1000) || null,
      data: d.data,
      hora: d.hora || null,
      repetir: d.repetir,
      avisar_antes_min: Math.max(0, Math.min(10080, Math.round(d.avisar_antes_min || 0))),
      pessoa_id: d.pessoa_id || null,
    },
  };
}

export async function criarLembrete(d: DadosLembrete): Promise<Resultado> {
  const v = validar(d);
  if ("erro" in v) return { erro: v.erro! };
  const sb = await createClient();
  const { error } = await sb.from("lembretes").insert({ ...v.linha, data_base: v.linha.data });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function editarLembrete(id: string, d: DadosLembrete): Promise<Resultado> {
  const v = validar(d);
  if ("erro" in v) return { erro: v.erro! };
  const sb = await createClient();
  // Mudou a data: as repetições passam a contar dela.
  const { error } = await sb.from("lembretes").update({ ...v.linha, data_base: v.linha.data }).eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Concluir: se repete, vai para a próxima data (sem escorregar o dia do mês). */
export async function concluirLembrete(id: string): Promise<Resultado> {
  const sb = await createClient();
  const { data: l, error: e1 } = await sb.from("lembretes").select("data_base, data, repetir").eq("id", id).maybeSingle();
  if (e1 || !l) return { erro: "Lembrete não encontrado." };
  const prox =
    l.repetir === "nao" ? null : (ocorrencias(l.data_base, l.repetir as Repeticao, somarDias(l.data, 1), somarDias(l.data, 800), 2)[0] ?? null);
  const { error } = await sb.rpc("concluir_lembrete", { p_id: id, p_proxima: prox });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function reabrirLembrete(id: string): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb.rpc("reabrir_lembrete", { p_id: id });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function adiarLembrete(id: string, minutos: number): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb
    .from("lembretes")
    .update({ proximo_aviso: new Date(Date.now() + minutos * 60_000).toISOString() })
    .eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export interface LembreteSalvo extends DadosLembrete {
  id: string;
  data_base: string;
}

/** Apaga; o "Desfazer" recria igual (recriarLembrete). */
export async function excluirLembrete(id: string): Promise<LembreteSalvo | { erro: string }> {
  const sb = await createClient();
  const { data, error } = await sb
    .from("lembretes")
    .select("id, titulo, detalhes, data_base, data, hora, repetir, avisar_antes_min, pessoa_id")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return { erro: "Lembrete não encontrado." };
  const { error: e2 } = await sb.from("lembretes").delete().eq("id", id);
  if (e2) return { erro: e2.message };
  refresh();
  return { ...(data as LembreteSalvo), detalhes: data.detalhes ?? "", hora: data.hora?.slice(0, 5) ?? "" };
}

export async function recriarLembrete(l: LembreteSalvo): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb.from("lembretes").insert({
    id: l.id,
    titulo: l.titulo,
    detalhes: l.detalhes || null,
    data_base: l.data_base,
    data: l.data,
    hora: l.hora || null,
    repetir: l.repetir,
    avisar_antes_min: l.avisar_antes_min,
    pessoa_id: l.pessoa_id,
  });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function salvarAvisos(a: { resumo_ativo: boolean; resumo_hora: string }): Promise<Resultado> {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.resumo_hora)) return { erro: "Hora inválida." };
  const sb = await createClient();
  const { data: auth } = await sb.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return { erro: "Sessão expirada." };
  // Junta com o que já existe (os Ajustes guardam outras chaves no mesmo lugar).
  const { data: atual } = await sb.from("preferencias").select("owner_id, avisos").maybeSingle();
  // Campos explícitos e tipados (nunca o objeto do cliente inteiro).
  const avisos = { ...((atual?.avisos as Record<string, unknown>) ?? {}), resumo_ativo: a.resumo_ativo === true, resumo_hora: a.resumo_hora };
  const { error } = atual
    ? await sb.from("preferencias").update({ avisos }).eq("owner_id", uid)
    : await sb.from("preferencias").insert({ owner_id: uid, avisos });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}
