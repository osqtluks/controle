import "server-only";
import { createClient } from "@/lib/supabase/server";
import { idsArquivados } from "@/modules/arquivo/dados";
import type { Cupom } from "./tipos";

export async function listarCupons(): Promise<Cupom[]> {
  const supabase = await createClient();
  const [{ data, error }, noArquivo] = await Promise.all([
    supabase.from("cupons_uso").select("*").order("created_at", { ascending: false }),
    idsArquivados("cupom"),
  ]);
  if (error) throw new Error(`Não foi possível carregar os cupons: ${error.message}`);
  return ((data ?? []) as Cupom[]).filter((c) => !noArquivo.has(c.id));
}
