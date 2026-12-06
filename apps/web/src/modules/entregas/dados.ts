import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Entrega, SaldoEntregador } from "./tipos";

const SELECT =
  "id, venda_id, modo, entregador_id, status, feita_em, nota, detalhes, custo_entregador_cents, conta_id, proximo_aviso, avisos, created_at, venda:vendas!inner(numero, data, total_cents, frete_cents, pagamento, cancelada_em, cliente:pessoas(id, nome, telefone, endereco, referencia)), entregador:pessoas!entregas_entregador_id_fkey(nome)";

async function comConta(lista: Omit<Entrega, "conta">[]): Promise<Entrega[]> {
  const ids = lista.map((e) => e.conta_id).filter((x): x is string => !!x);
  const contas = new Map<string, { restante_cents: number; pago_cents: number }>();
  if (ids.length) {
    const supabase = await createClient();
    const { data } = await supabase.from("contas_saldo").select("id, restante_cents, pago_cents").in("id", ids);
    for (const c of data ?? []) contas.set(c.id as string, { restante_cents: c.restante_cents, pago_cents: c.pago_cents });
  }
  return lista.map((e) => ({ ...e, conta: e.conta_id ? (contas.get(e.conta_id) ?? null) : null }));
}

/** Entregas/retiradas de vendas não canceladas. */
export async function listarEntregas(filtro?: { pendentes?: boolean; vendaId?: string }): Promise<Entrega[]> {
  const supabase = await createClient();
  let q = supabase.from("entregas").select(SELECT).is("venda.cancelada_em", null).order("created_at", { ascending: false });
  if (filtro?.pendentes) q = q.eq("status", "pendente");
  if (filtro?.vendaId) q = q.eq("venda_id", filtro.vendaId);
  const { data, error } = await q;
  if (error) throw new Error(`Não foi possível carregar as entregas: ${error.message}`);
  return comConta((data ?? []) as unknown as Omit<Entrega, "conta">[]);
}

export async function entregaDaVenda(vendaId: string): Promise<Entrega | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("entregas").select(SELECT).eq("venda_id", vendaId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return (await comConta([data as unknown as Omit<Entrega, "conta">]))[0]!;
}

export async function saldosEntregadores(): Promise<SaldoEntregador[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("entregadores_saldo").select("*").order("nome");
  if (error) throw new Error(error.message);
  return (data ?? []) as SaldoEntregador[];
}

/** Quem pode entregar: "EU" sempre primeiro (criado na hora, se ainda não existir), depois os entregadores. */
export async function listarEntregadores(): Promise<{ id: string; nome: string; eu?: boolean }[]> {
  const supabase = await createClient();
  const [{ data: eu }, { data }] = await Promise.all([
    supabase.rpc("pessoa_eu"),
    supabase.from("pessoas").select("id, nome, sou_eu").contains("flags", ["entregador"]).eq("arquivada", false).order("nome"),
  ]);
  const outros = (data ?? []).filter((p) => !p.sou_eu && p.id !== eu).map((p) => ({ id: p.id as string, nome: p.nome as string }));
  return eu ? [{ id: eu as string, nome: "EU (eu mesmo)", eu: true }, ...outros] : outros;
}
