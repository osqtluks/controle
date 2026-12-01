import "server-only";
import { diasEntre, type CompraCliente } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import { agoraSP, CAMPOS_PROMO, type ClientePromo, type PromocaoLinha, type UsosPromo } from "./tipos";

export async function listarPromocoes(): Promise<PromocaoLinha[]> {
  const sb = await createClient();
  const { data, error } = await sb.from("promocoes").select(CAMPOS_PROMO).eq("arquivada", false).order("ativa", { ascending: false }).order("prioridade").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as PromocaoLinha[];
}

export async function usosPromocoes(): Promise<UsosPromo> {
  const sb = await createClient();
  const { data } = await sb.from("promocoes_usos").select("promocao_id, cliente_id, usos");
  const u: UsosPromo = {};
  for (const r of (data ?? []) as { promocao_id: string; cliente_id: string | null; usos: number }[]) {
    const x = (u[r.promocao_id] ??= { total: 0, porCliente: {} });
    x.total += r.usos;
    if (r.cliente_id) x.porCliente[r.cliente_id] = (x.porCliente[r.cliente_id] ?? 0) + r.usos;
  }
  return u;
}

/** Contexto do cliente para as promoções, a partir das compras dele (brindes não contam). */
export function clientePromo(id: string, compras: readonly CompraCliente[], flags: string[]): ClientePromo {
  const reais = compras.filter((c) => !c.brinde);
  const hoje = agoraSP().dia;
  const ultima = reais.reduce<string | null>((m, c) => (!m || c.data > m ? c.data : m), null);
  return {
    id,
    comprasAntes: reais.length,
    diasSemComprar: ultima ? diasEntre(ultima, hoje) : null,
    comprasNoMes: reais.filter((c) => c.data.slice(0, 7) === hoje.slice(0, 7)).length,
    flags,
  };
}
