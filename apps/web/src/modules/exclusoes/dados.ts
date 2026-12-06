import "server-only";
import { createClient } from "@/lib/supabase/server";
import { situacaoPanico } from "@/lib/panico-servidor";
import type { Exclusao } from "./tipos";

export async function listarExclusoes(): Promise<Exclusao[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exclusoes")
    .select("id, tipo, entidade, registro_id, nome, resumo, em, restaurado_em")
    .order("em", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Não foi possível carregar as exclusões: ${error.message}`);
  const xs = (data ?? []) as Exclusao[];
  // Modo pânico: nada de módulos escondidos (nem contas de negócio).
  const pan = await situacaoPanico();
  if (!pan.ativo) return xs;
  const DONO: Record<string, string> = { produto: "produtos", venda: "vendas", rascunho: "vendas", conta: "contas", pessoa: "pessoas", consumo: "consumo", lista: "produtos", categoria: "produtos" };
  const { data: neg } = await supabase.from("contas").select("id").eq("panico", true);
  const negocio = new Set((neg ?? []).map((x) => x.id as string));
  return xs.filter((e) => !pan.somem.has(DONO[e.entidade] ?? "") && !(e.entidade === "conta" && negocio.has(e.registro_id)));
}
