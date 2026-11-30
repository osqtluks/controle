"use server";

import { refresh } from "next/cache";
import { vpd, type FaseCultivo, type Retangulo } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import type { Ambiente, DadosRegistro, Registro, TipoRegistro } from "./tipos";

type Resultado = { ok: true; id?: string } | { erro: string };
const FASES: FaseCultivo[] = ["germinacao", "muda", "vegetativo", "floracao", "secagem", "cura", "finalizada"];

async function enviarFoto(f: File): Promise<string> {
  const sb = await createClient();
  const { data: auth } = await sb.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) throw new Error("Sessão expirada.");
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from("cultivo").upload(path, f, { contentType: f.type || "image/jpeg" });
  if (error) throw new Error(`Falha ao enviar a foto: ${error.message}`);
  return path;
}

// ── Ambientes ──

export async function salvarAmbiente(d: {
  id?: string;
  nome: string;
  tipo: Ambiente["tipo"];
  altura_cm: number | null;
  luz: string;
  luz_watts: number | null;
  notas: string;
  arquivado?: boolean;
}): Promise<Resultado> {
  if (!d.nome.trim()) return { erro: "Dê um nome ao ambiente." };
  const sb = await createClient();
  const linha = {
    nome: d.nome.trim().slice(0, 60),
    tipo: d.tipo,
    altura_cm: d.altura_cm && d.altura_cm > 0 ? Math.round(d.altura_cm) : null,
    luz: d.luz.trim().slice(0, 200) || null,
    luz_watts: d.luz_watts && d.luz_watts >= 0 ? Math.round(d.luz_watts) : null,
    notas: d.notas.trim().slice(0, 2000) || null,
    arquivado: d.arquivado ?? false,
    updated_at: new Date().toISOString(),
  };
  if (d.id) {
    const { error } = await sb.from("cult_ambientes").update(linha).eq("id", d.id);
    if (error) return { erro: error.message };
    refresh();
    return { ok: true, id: d.id };
  }
  const { data, error } = await sb
    .from("cult_ambientes")
    .insert({ ...linha, formas: [{ id: "r1", x: 0, y: 0, w: 120, h: 120, grupo: "g1" }] })
    .select("id")
    .single();
  if (error) return { erro: error.message };
  refresh();
  return { ok: true, id: data.id };
}

/** Salva o desenho do espaço (retângulos em cm). */
export async function salvarFormas(id: string, formas: Retangulo[]): Promise<Resultado> {
  if (formas.length > 60) return { erro: "No máximo 60 retângulos." };
  for (const r of formas)
    if (![r.x, r.y, r.w, r.h].every(Number.isFinite) || r.w < 5 || r.h < 5 || r.w > 100000 || r.h > 100000) return { erro: "Medida inválida (mínimo 5 cm)." };
  const sb = await createClient();
  const limpo = formas.map((r) => ({ id: String(r.id).slice(0, 20), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h), grupo: String(r.grupo).slice(0, 20) }));
  const { error } = await sb.from("cult_ambientes").update({ formas: limpo, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

// ── Plantas ──

export async function salvarPlanta(fd: FormData): Promise<Resultado> {
  const t = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max) || null;
  const nome = t("nome", 60);
  if (!nome) return { erro: "Dê um nome à planta." };
  const fase = String(fd.get("fase") ?? "germinacao") as FaseCultivo;
  if (!FASES.includes(fase)) return { erro: "Fase inválida." };
  const vaso = Number(String(fd.get("vaso_litros") ?? "").replace(",", "."));
  const linha = {
    nome,
    genetica: t("genetica", 80),
    banco: t("banco", 80),
    tipo: fd.get("tipo") === "auto" ? "auto" : "foto",
    origem: fd.get("origem") === "clone" ? "clone" : "semente",
    ambiente_id: t("ambiente_id", 40),
    vaso_litros: Number.isFinite(vaso) && vaso > 0 ? vaso : null,
    substrato: t("substrato", 80),
    inicio: t("inicio", 10) ?? new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }),
    notas: t("notas", 2000),
    updated_at: new Date().toISOString(),
  };
  const sb = await createClient();
  const id = t("id", 40);
  const foto = fd.get("foto");
  let foto_path: string | undefined;
  if (foto instanceof File && foto.size > 0) {
    try {
      foto_path = await enviarFoto(foto);
    } catch (e) {
      return { erro: (e as Error).message };
    }
  }
  if (id) {
    const { error } = await sb.from("cult_plantas").update({ ...linha, ...(foto_path ? { foto_path } : {}) }).eq("id", id);
    if (error) return { erro: error.message };
    refresh();
    return { ok: true, id };
  }
  const { data, error } = await sb
    .from("cult_plantas")
    .insert({ ...linha, fase, fase_desde: linha.inicio, ...(foto_path ? { foto_path } : {}) })
    .select("id")
    .single();
  if (error) return { erro: error.message };
  refresh();
  return { ok: true, id: data.id };
}

export async function posicionarPlanta(id: string, x: number | null, y: number | null): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb
    .from("cult_plantas")
    .update({ pos_x: x === null ? null : Math.round(x), pos_y: y === null ? null : Math.round(y) })
    .eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Muda de fase e registra no diário (dá para desfazer voltando a fase anterior). */
export async function mudarFase(id: string, para: FaseCultivo, dia: string): Promise<Resultado> {
  if (!FASES.includes(para)) return { erro: "Fase inválida." };
  const sb = await createClient();
  const { data: p } = await sb.from("cult_plantas").select("fase, ambiente_id").eq("id", id).maybeSingle();
  if (!p) return { erro: "Planta não encontrada." };
  if (p.fase === para) return { ok: true };
  const { error } = await sb.from("cult_plantas").update({ fase: para, fase_desde: dia, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { erro: error.message };
  await sb.from("cult_registros").insert({ planta_id: id, tipo: "fase", em: new Date(`${dia}T12:00:00-03:00`).toISOString(), dados: { de: p.fase, para } });
  refresh();
  return { ok: true };
}

export async function arquivarPlanta(id: string, arquivada: boolean): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb.from("cult_plantas").update({ arquivada }).eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

// ── Diário ──

const num = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return String(v ?? "").trim() !== "" && Number.isFinite(n) ? n : undefined;
};

export async function registrar(fd: FormData): Promise<Resultado> {
  const tipo = String(fd.get("tipo")) as TipoRegistro;
  const plantaIds = fd.getAll("planta_id").map(String).filter(Boolean);
  const ambienteId = String(fd.get("ambiente_id") ?? "") || null;
  if (!plantaIds.length && !ambienteId) return { erro: "Escolha a planta ou o ambiente." };
  const dados: DadosRegistro = {};
  for (const k of ["agua_l", "ph", "ec", "ppm", "runoff_ph", "runoff_ec", "temp_c", "umidade", "altura_cm", "ppfd", "horas_luz", "umido_g", "seco_g"] as const) {
    const v = num(fd.get(k));
    if (v !== undefined) dados[k] = v;
  }
  if (dados.ph !== undefined && (dados.ph < 0 || dados.ph > 14)) return { erro: "pH vai de 0 a 14." };
  if (dados.umidade !== undefined && (dados.umidade < 0 || dados.umidade > 100)) return { erro: "Umidade vai de 0 a 100%." };
  if (dados.temp_c !== undefined && dados.umidade !== undefined) dados.vpd = vpd(dados.temp_c, dados.umidade);
  try {
    const itens = JSON.parse(String(fd.get("itens") || "[]")) as { nome: string; ml_l: number }[];
    const ok = itens.filter((i) => i.nome?.trim() && Number.isFinite(Number(i.ml_l)) && Number(i.ml_l) > 0);
    if (ok.length) dados.itens = ok.map((i) => ({ nome: i.nome.trim().slice(0, 60), ml_l: Number(i.ml_l) }));
  } catch {
    return { erro: "Nutrientes inválidos." };
  }
  const nota = String(fd.get("nota") ?? "").trim().slice(0, 2000) || null;
  const emTxt = String(fd.get("em") ?? "");
  const em = emTxt ? new Date(emTxt).toISOString() : new Date().toISOString();
  let foto_path: string | null = null;
  const foto = fd.get("foto");
  if (foto instanceof File && foto.size > 0) {
    try {
      foto_path = await enviarFoto(foto);
    } catch (e) {
      return { erro: (e as Error).message };
    }
  }
  if (!nota && !foto_path && !Object.keys(dados).length) return { erro: "Preencha pelo menos um campo, uma nota ou uma foto." };
  const sb = await createClient();
  type Linha = { planta_id: string | null; ambiente_id: string | null; tipo: TipoRegistro; dados: DadosRegistro; nota: string | null; foto_path: string | null; em: string };
  const linhas: Linha[] = plantaIds.length
    ? plantaIds.map((p) => ({ planta_id: p, ambiente_id: null, tipo, dados, nota, foto_path, em }))
    : [{ planta_id: null, ambiente_id: ambienteId, tipo, dados, nota, foto_path, em }];
  const { error } = await sb.from("cult_registros").insert(linhas);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Apaga do diário; o "Desfazer" recria igual. */
export async function excluirRegistro(id: string): Promise<Registro | { erro: string }> {
  const sb = await createClient();
  const { data } = await sb.from("cult_registros").select("id, planta_id, ambiente_id, em, tipo, dados, nota, foto_path").eq("id", id).maybeSingle();
  if (!data) return { erro: "Registro não encontrado." };
  const { error } = await sb.from("cult_registros").delete().eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return data as Registro;
}

export async function recriarRegistro(r: Registro): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb.from("cult_registros").insert({
    id: r.id,
    planta_id: r.planta_id,
    ambiente_id: r.ambiente_id,
    em: r.em,
    tipo: r.tipo,
    dados: r.dados,
    nota: r.nota,
    foto_path: r.foto_path,
  });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

