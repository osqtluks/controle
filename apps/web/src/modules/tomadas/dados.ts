import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Credenciais } from "@/lib/tuya";
import type { HorarioTomada } from "@ct/core";
import type { ConexaoTuya, Tomada } from "./tipos";

export async function listarTomadas(): Promise<Tomada[]> {
  const sb = await createClient();
  const { data, error } = await sb
    .from("tomadas")
    .select("id, nome, device_id, codigo, ambiente_id, ordem, ligada, potencia_w, lida_em")
    .order("ordem")
    .order("nome");
  if (error) throw new Error(error.message);
  return (data ?? []) as Tomada[];
}

/** Para a tela: sem a chave secreta. */
export async function lerConexao(): Promise<ConexaoTuya | null> {
  const c = await credenciais();
  if (!c) return null;
  const sb = await createClient();
  const { data } = await sb.from("tuya_conexoes").select("testada_em").maybeSingle();
  return { regiao: c.regiao, access_id: c.access_id, secret_final: c.access_secret.slice(-4), testada_em: data?.testada_em ?? null };
}

/** Para o servidor falar com a Tuya (nunca mandar isto para o navegador). */
export async function credenciais(): Promise<Credenciais | null> {
  const sb = await createClient();
  const { data } = await sb.from("tuya_conexoes").select("regiao, access_id, access_secret").maybeSingle();
  return (data as Credenciais) ?? null;
}

export interface SituacaoTomadas {
  nomes: Record<string, string>;
  horarios: HorarioTomada[];
  falha: { em: string; msg: string | null } | null;
  /** Conferências das últimas 24 h (mais nova primeiro). */
  conferencias: { tomada_id: string; dia: string; hora: string; ligar: boolean; resultado: "pendente" | "ok" | "errado" | "falha"; detalhe: string | null; em: string }[];
}

/** Para o Painel: horários, última conferência e se a Tuya parou de responder (null = sem tomadas). */
export async function situacaoTomadas(): Promise<SituacaoTomadas | null> {
  const sb = await createClient();
  const [{ data: ts }, { data: con }, { data: hs }, { data: cs }] = await Promise.all([
    sb.from("tomadas").select("id, nome").order("ordem").order("nome"),
    sb.from("tuya_conexoes").select("falha_em, falha_msg").maybeSingle(),
    sb.from("tomada_horarios").select("tomada_id, hora, ligar, dias, data"),
    sb
      .from("tomada_conferencias")
      .select("tomada_id, dia, hora, ligar, resultado, detalhe, em")
      .gte("em", new Date(Date.now() - 86_400_000).toISOString())
      .order("em", { ascending: false })
      .limit(40),
  ]);
  if (!ts?.length || !con) return null;
  return {
    nomes: Object.fromEntries(ts.map((t) => [t.id as string, t.nome as string])),
    horarios: (hs ?? []).map((h) => ({ tomadaId: h.tomada_id, hora: String(h.hora).slice(0, 5), ligar: h.ligar, dias: h.dias, data: h.data })),
    falha: con.falha_em ? { em: con.falha_em as string, msg: (con.falha_msg as string | null) ?? null } : null,
    conferencias: (cs ?? []).map((c) => ({ ...c, hora: String(c.hora).slice(0, 5) })) as SituacaoTomadas["conferencias"],
  };
}
