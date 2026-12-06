import "server-only";
import { CATEGORIAS_PADRAO } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import { emPanico } from "@/lib/panico-servidor";
import type { Carteira, Categoria, LancamentoLinha, OrigemLancamento } from "./tipos";

/** Carteiras, categorias e todos os lançamentos (uso pessoal: volume pequeno). Cria o básico na primeira vez. */
export async function dadosFinancas(): Promise<{ carteiras: Carteira[]; categorias: Categoria[]; lancamentos: LancamentoLinha[] }> {
  const sb = await createClient();
  let [{ data: carteiras }, { data: categorias }] = await Promise.all([
    sb.from("fin_carteiras").select("id, nome, tipo, saldo_inicial_cents, arquivada, ordem").order("ordem").order("created_at"),
    sb.from("fin_categorias").select("id, nome, tipo, emoji, orcamento_cents, arquivada").order("nome"),
  ]);
  if (!carteiras?.length) {
    const { data } = await sb
      .from("fin_carteiras")
      .insert([
        { nome: "Banco", tipo: "banco", ordem: 0 },
        { nome: "Dinheiro", tipo: "dinheiro", ordem: 1 },
      ])
      .select("id, nome, tipo, saldo_inicial_cents, arquivada, ordem");
    carteiras = data ?? [];
  }
  if (!categorias?.length) {
    const { data } = await sb.from("fin_categorias").insert(CATEGORIAS_PADRAO).select("id, nome, tipo, emoji, orcamento_cents, arquivada");
    categorias = (data ?? []).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }
  const [{ data: lancamentos, error }, origens] = await Promise.all([
    sb
      .from("fin_lancamentos")
      .select("id, tipo, carteira_id, destino_id, categoria_id, valor_cents, data, descricao, estornado_em, created_at, corrige_id")
      .order("data", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20000),
    origensDoExtrato(),
  ]);
  if (error) throw new Error(error.message);
  const linhas = ((lancamentos ?? []) as LancamentoLinha[]).map((l) => ({
    ...l,
    origem: origens.get(l.id) ?? (l.corrige_id ? { tipo: "correcao" as const, corrigeId: l.corrige_id } : { tipo: "manual" as const }),
  }));
  return { carteiras: carteiras as Carteira[], categorias: categorias as Categoria[], lancamentos: linhas };
}

type ImportadoBruto = {
  lancamento_id: string;
  data: string;
  descricao: string | null;
  pagamento: { conta: { id: string; numero: number; tipo: "receber" | "pagar"; venda_id: string | null; panico: boolean; pessoa: { nome: string } | null } | null } | null;
};

/** Lançamentos que vieram do extrato, com a conta que abateram. No pânico, conta do negócio não aparece. */
async function origensDoExtrato(): Promise<Map<string, OrigemLancamento>> {
  const sb = await createClient();
  const [{ data }, panico] = await Promise.all([
    sb
      .from("fin_importados")
      .select("lancamento_id, data, descricao, pagamento:pagamentos(conta:contas(id, numero, tipo, venda_id, panico, pessoa:pessoas(nome)))")
      .not("lancamento_id", "is", null)
      .limit(20000),
    emPanico(),
  ]);
  const m = new Map<string, OrigemLancamento>();
  for (const r of (data ?? []) as unknown as ImportadoBruto[]) {
    const c = r.pagamento?.conta;
    m.set(r.lancamento_id, {
      tipo: "extrato",
      data: r.data,
      descricao: r.descricao,
      conta: c && !(panico && c.panico) ? { id: c.id, numero: c.numero, tipo: c.tipo, pessoa: c.pessoa?.nome ?? null, vendaId: c.venda_id } : null,
    });
  }
  return m;
}
