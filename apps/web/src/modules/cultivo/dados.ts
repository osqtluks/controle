import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Ambiente, Planta, Registro } from "./tipos";

const TTL = 60 * 60;
const CAMPOS_PLANTA =
  "id, nome, genetica, banco, tipo, origem, ambiente_id, pos_x, pos_y, vaso_litros, substrato, fase, inicio, fase_desde, foto_path, notas, arquivada";

async function assinar(paths: (string | null)[]): Promise<Map<string, string>> {
  const ps = [...new Set(paths.filter((p): p is string => !!p))];
  if (!ps.length) return new Map();
  const sb = await createClient();
  const { data } = await sb.storage.from("cultivo").createSignedUrls(ps, TTL);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl as string]));
}

export async function listarAmbientes(): Promise<Ambiente[]> {
  const sb = await createClient();
  const { data, error } = await sb.from("cult_ambientes").select("id, nome, tipo, formas, altura_cm, luz, luz_watts, notas, arquivado").order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []) as Ambiente[];
}

export async function obterAmbiente(id: string): Promise<Ambiente | null> {
  const sb = await createClient();
  const { data } = await sb.from("cult_ambientes").select("id, nome, tipo, formas, altura_cm, luz, luz_watts, notas, arquivado").eq("id", id).maybeSingle();
  return (data as Ambiente) ?? null;
}

export async function listarPlantas(): Promise<Planta[]> {
  const sb = await createClient();
  const { data, error } = await sb.from("cult_plantas").select(CAMPOS_PLANTA).order("inicio", { ascending: false });
  if (error) throw new Error(error.message);
  const ps = (data ?? []) as Planta[];
  const urls = await assinar(ps.map((p) => p.foto_path));
  return ps.map((p) => ({ ...p, foto_url: p.foto_path ? (urls.get(p.foto_path) ?? null) : null }));
}

export async function obterPlanta(id: string): Promise<Planta | null> {
  const sb = await createClient();
  const { data } = await sb.from("cult_plantas").select(CAMPOS_PLANTA).eq("id", id).maybeSingle();
  if (!data) return null;
  const p = data as Planta;
  const urls = await assinar([p.foto_path]);
  return { ...p, foto_url: p.foto_path ? (urls.get(p.foto_path) ?? null) : null };
}

/** Diário de uma planta (inclui registros do ambiente dela) ou de um ambiente. */
export async function listarRegistros(f: { plantaId?: string; ambienteId?: string | null }): Promise<Registro[]> {
  const sb = await createClient();
  let q = sb.from("cult_registros").select("id, planta_id, ambiente_id, em, tipo, dados, nota, foto_path").order("em", { ascending: false }).limit(1000);
  if (f.plantaId && f.ambienteId) q = q.or(`planta_id.eq.${f.plantaId},and(ambiente_id.eq.${f.ambienteId},planta_id.is.null)`);
  else if (f.plantaId) q = q.eq("planta_id", f.plantaId);
  else if (f.ambienteId) q = q.eq("ambiente_id", f.ambienteId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const rs = (data ?? []) as Registro[];
  const urls = await assinar(rs.map((r) => r.foto_path));
  return rs.map((r) => ({ ...r, foto_url: r.foto_path ? (urls.get(r.foto_path) ?? null) : null }));
}

/** Último registro de cada tipo por planta (para os cards: "regada há 2 dias"). */
export async function ultimosPorPlanta(): Promise<Map<string, { rega?: string; medicao?: Registro; ultimo?: string }>> {
  const sb = await createClient();
  const { data } = await sb
    .from("cult_registros")
    .select("planta_id, ambiente_id, em, tipo, dados")
    .order("em", { ascending: false })
    .limit(3000);
  const m = new Map<string, { rega?: string; medicao?: Registro; ultimo?: string }>();
  for (const r of (data ?? []) as Registro[]) {
    if (!r.planta_id) continue;
    const x = m.get(r.planta_id) ?? {};
    if (!x.ultimo) x.ultimo = r.em;
    if (!x.rega && (r.tipo === "rega" || r.tipo === "nutrientes")) x.rega = r.em;
    if (!x.medicao && r.tipo === "medicao") x.medicao = r;
    m.set(r.planta_id, x);
  }
  return m;
}
