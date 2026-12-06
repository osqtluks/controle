import "server-only";
import { createClient } from "@/lib/supabase/server";
import { idsArquivados } from "@/modules/arquivo/dados";
import { emPanico } from "@/lib/panico-servidor";
import type { Conta, EventoConta, Pagamento, Parcela } from "./tipos";

/** contas_saldo não tem as colunas novas de contas: junta a data do negócio e o "some no pânico" aqui. */
async function comDataNegocio<T extends Conta>(contas: T[]): Promise<T[]> {
  if (!contas.length) return contas;
  const supabase = await createClient();
  const { data } = await supabase.from("contas").select("id, data_negocio, panico");
  const m = new Map((data ?? []).map((x) => [x.id as string, x as { data_negocio: string | null; panico: boolean }]));
  const xs = contas.map((c) => ({ ...c, data_negocio: m.get(c.id)?.data_negocio ?? null, panico: m.get(c.id)?.panico ?? true }));
  // Modo pânico ligado neste aparelho: as de negócio nem saem do servidor.
  return (await emPanico()) ? xs.filter((c) => !c.panico) : xs;
}

/** Contas quitadas/canceladas guardadas no Arquivo ficam de fora da lista. */
export async function listarContas(): Promise<Conta[]> {
  const supabase = await createClient();
  const [{ data, error }, noArquivo] = await Promise.all([
    supabase.from("contas_saldo").select("*, pessoa:pessoas(nome)").order("proximo_vencimento", { ascending: true, nullsFirst: false }),
    idsArquivados("conta"),
  ]);
  if (error) throw new Error(`Não foi possível carregar as contas: ${error.message}`);
  return comDataNegocio(((data ?? []) as Conta[]).filter((c) => !noArquivo.has(c.id)));
}

export async function obterConta(id: string) {
  const supabase = await createClient();
  const [c, p, pg, ev] = await Promise.all([
    supabase.from("contas_saldo").select("*, pessoa:pessoas(nome)").eq("id", id).maybeSingle(),
    supabase.from("parcelas_saldo").select("*").eq("conta_id", id).order("numero"),
    supabase.from("pagamentos").select("*").eq("conta_id", id).order("data", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("conta_eventos").select("id, tipo, dados, em").eq("conta_id", id).order("em", { ascending: false }),
  ]);
  for (const r of [c, p, pg, ev]) if (r.error) throw new Error(r.error.message);
  if (!c.data) return null;
  const conta = (await comDataNegocio([c.data as Conta]))[0];
  if (!conta) return null;
  return {
    conta,
    parcelas: (p.data ?? []) as Parcela[],
    pagamentos: (pg.data ?? []) as Pagamento[],
    eventos: (ev.data ?? []) as EventoConta[],
  };
}

/** Contas abertas (para o Painel). */
export async function contasAbertas(): Promise<Conta[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contas_saldo")
    .select("*, pessoa:pessoas(nome)")
    .is("cancelada_em", null)
    .gt("restante_cents", 0)
    .order("proximo_vencimento", { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return comDataNegocio((data ?? []) as Conta[]);
}

export async function contaDaVenda(vendaId: string): Promise<Conta | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("contas_saldo").select("*, pessoa:pessoas(nome)").eq("venda_id", vendaId).maybeSingle();
  return (data as Conta) ?? null;
}

/** Parcelas de várias contas de uma vez (Painel). */
export async function parcelasDasContas(ids: string[]) {
  if (!ids.length) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("parcelas_saldo")
    .select("id, conta_id, numero, valor_cents, restante_cents, vencimento_atual, dias_remarcados")
    .in("conta_id", ids)
    .order("numero");
  return (data ?? []) as { id: string; conta_id: string; numero: number; valor_cents: number; restante_cents: number; vencimento_atual: string | null; dias_remarcados: number }[];
}
