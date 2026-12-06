import "server-only";
import { diasAteAcabar, perfilCliente, somarDias, type Cents, type DataISO, type Dg, type VendaRel } from "@ct/core";
import { FUSO } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";
import { comprasPorCliente } from "@/modules/pessoas/dados";

const diaDe = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: FUSO });
const inicio = (d: DataISO) => `${d}T00:00:00-03:00`;
const fim = (d: DataISO) => `${somarDias(d, 1)}T00:00:00-03:00`;

type Linha = {
  data: string;
  cliente_id: string | null;
  total_cents: number;
  frete_cents: number;
  custo_cents: number;
  desconto_cents: number;
  desconto_geral_cents: number;
  brinde: boolean;
  tipo: VendaRel["tipo"];
  pagamento: string;
  itens: { produto_id: string; quantidade_dg: number; total_cents: number; desconto_geral_cents: number; custo_cents: number; produto: { nome: string } | null }[];
};

/** Vendas não canceladas de [de, ate] (dias em Brasília), no formato do @ct/core. */
export async function vendasDoPeriodo(de: DataISO, ate: DataISO): Promise<VendaRel[]> {
  const sb = await createClient();
  const { data, error } = await sb
    .from("vendas")
    .select(
      "data, cliente_id, total_cents, frete_cents, custo_cents, desconto_cents, desconto_geral_cents, brinde, tipo, pagamento, itens:venda_itens(produto_id, quantidade_dg, total_cents, desconto_geral_cents, custo_cents, produto:produtos(nome))",
    )
    .is("cancelada_em", null)
    .gte("data", inicio(de))
    .lt("data", fim(ate))
    .limit(10000);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as Linha[]).map((v) => ({
    data: diaDe(v.data),
    clienteId: v.cliente_id,
    totalCents: v.total_cents,
    freteCents: v.frete_cents,
    custoCents: v.custo_cents,
    descontoCents: v.desconto_cents + v.desconto_geral_cents,
    brinde: v.brinde,
    tipo: v.tipo,
    fiado: v.pagamento === "fiado",
    itens: v.itens.map((i) => ({
      produtoId: i.produto_id,
      produto: i.produto?.nome ?? "?",
      dg: i.quantidade_dg,
      totalCents: i.total_cents - i.desconto_geral_cents,
      custoCents: i.custo_cents,
    })),
  }));
}

/** Entregas feitas no período: frete cobrado × o que o entregador cobrou. */
export async function entregasDoPeriodo(de: DataISO, ate: DataISO) {
  const sb = await createClient();
  const { data } = await sb
    .from("entregas")
    .select("modo, custo_entregador_cents, nota, venda:vendas!inner(frete_cents, cancelada_em)")
    .eq("status", "feita")
    .is("venda.cancelada_em", null)
    .gte("feita_em", inicio(de))
    .lt("feita_em", fim(ate));
  const xs = (data ?? []) as unknown as { modo: string; custo_entregador_cents: number; nota: number | null; venda: { frete_cents: number } }[];
  const entregas = xs.filter((x) => x.modo === "entrega");
  const notas = xs.map((x) => x.nota).filter((n): n is number => n !== null);
  return {
    entregas: entregas.length,
    retiradas: xs.length - entregas.length,
    freteCents: entregas.reduce((s, x) => s + x.venda.frete_cents, 0),
    custoCents: entregas.reduce((s, x) => s + x.custo_entregador_cents, 0),
    notaMedia: notas.length ? notas.reduce((s, n) => s + n, 0) / notas.length : null,
  };
}

/** Compras de estoque por fornecedor no período. */
export async function comprasPorFornecedor(de: DataISO, ate: DataISO) {
  const sb = await createClient();
  const { data } = await sb
    .from("lotes")
    .select("fornecedor_id, quantidade_dg, custo_total_cents, data_compra, fornecedor:pessoas(nome)")
    .gte("data_compra", de)
    .lte("data_compra", ate);
  const m = new Map<string, { id: string | null; nome: string; dg: Dg; custoCents: Cents; compras: number; ultima: string }>();
  for (const l of (data ?? []) as unknown as { fornecedor_id: string | null; quantidade_dg: number; custo_total_cents: number; data_compra: string; fornecedor: { nome: string } | null }[]) {
    const k = l.fornecedor_id ?? "_";
    const x = m.get(k) ?? { id: l.fornecedor_id, nome: l.fornecedor?.nome ?? "Sem fornecedor", dg: 0, custoCents: 0, compras: 0, ultima: l.data_compra };
    x.dg += l.quantidade_dg;
    x.custoCents += l.custo_total_cents;
    x.compras++;
    if (l.data_compra > x.ultima) x.ultima = l.data_compra;
    m.set(k, x);
  }
  return [...m.values()];
}

export async function nomesDePessoas(): Promise<Record<string, string>> {
  const sb = await createClient();
  const { data } = await sb.from("pessoas").select("id, nome");
  return Object.fromEntries(((data ?? []) as { id: string; nome: string }[]).map((p) => [p.id, p.nome]));
}

/** Estoque: em quantos dias acaba no ritmo dos últimos 30 dias. */
export async function previsaoEstoque(hoje: DataISO) {
  const sb = await createClient();
  const [{ data: ps }, vendas] = await Promise.all([
    sb.from("produtos_estoque").select("id, nome, estoque_dg, lim_acabando_dg").eq("arquivado", false),
    vendasDoPeriodo(somarDias(hoje, -29), hoje),
  ]);
  const vendido = new Map<string, number>();
  for (const v of vendas) for (const i of v.itens) vendido.set(i.produtoId, (vendido.get(i.produtoId) ?? 0) + i.dg);
  return ((ps ?? []) as { id: string; nome: string; estoque_dg: number; lim_acabando_dg: number }[]).map((p) => {
    const dias = diasAteAcabar(p.estoque_dg, vendido.get(p.id) ?? 0, 30);
    return {
      id: p.id,
      nome: p.nome,
      estoqueDg: p.estoque_dg,
      vendido30Dg: vendido.get(p.id) ?? 0,
      dias,
      acabaEm: dias !== null ? somarDias(hoje, dias) : null,
    };
  });
}

/** Contas abertas (para idade das dívidas e fluxo previsto). */
export async function parcelasAbertas() {
  const sb = await createClient();
  const { data: ps } = await sb.from("parcelas_saldo").select("conta_id, restante_cents, vencimento_atual").gt("restante_cents", 0);
  const lista = (ps ?? []) as { conta_id: string; restante_cents: number; vencimento_atual: string | null }[];
  if (!lista.length) return [];
  const { data: cs } = await sb
    .from("contas")
    .select("id, tipo, cancelada_em, pessoa:pessoas(nome), descricao")
    .in("id", [...new Set(lista.map((p) => p.conta_id))]);
  const porId = new Map(((cs ?? []) as unknown as { id: string; tipo: "receber" | "pagar"; cancelada_em: string | null; pessoa: { nome: string } | null; descricao: string }[]).map((c) => [c.id, c]));
  return lista
    .map((p) => ({ p, c: porId.get(p.conta_id) }))
    .filter((x) => x.c && !x.c.cancelada_em)
    .map(({ p, c }) => ({
      contaId: p.conta_id,
      tipo: c!.tipo,
      nome: c!.pessoa?.nome ?? c!.descricao,
      restanteCents: p.restante_cents,
      vencimento: p.vencimento_atual,
    }));
}

/** Quem deve voltar nos próximos dias e quem está esfriando (31–60 dias sem comprar). */
export async function previsaoClientes(hoje: DataISO) {
  const sb = await createClient();
  const [{ data: ps }, compras] = await Promise.all([
    sb.from("pessoas").select("id, nome, telefone, tipo").eq("arquivada", false).neq("tipo", "fornecedor"),
    comprasPorCliente(),
  ]);
  const out = ((ps ?? []) as { id: string; nome: string; telefone: string | null }[]).map((p) => ({ ...p, perfil: perfilCliente(compras.get(p.id) ?? [], hoje) }));
  const fimSemana = somarDias(hoje, 7);
  return {
    voltam: out
      .filter((x) => x.perfil.previsaoProxima && x.perfil.status !== "parado" && x.perfil.previsaoProxima <= fimSemana)
      .sort((a, b) => a.perfil.previsaoProxima!.localeCompare(b.perfil.previsaoProxima!)),
    esfriando: out.filter((x) => x.perfil.status === "esfriando").sort((a, b) => b.perfil.gastoCents - a.perfil.gastoCents),
  };
}

/** Tudo que o fechamento de um mês precisa: vendas, pagamentos de contas, compras, consumo e finanças pessoais. */
export async function dadosFechamento(de: DataISO, ate: DataISO) {
  const sb = await createClient();
  const [vendas, pag, lotes, cons, lanc] = await Promise.all([
    vendasDoPeriodo(de, ate),
    sb.from("pagamentos").select("valor_cents, conta:contas(tipo, origem)").is("estornado_em", null).gte("data", de).lte("data", ate).limit(20000),
    sb.from("lotes").select("custo_total_cents, pagamento").gte("data_compra", de).lte("data_compra", ate).limit(20000),
    sb.from("consumos").select("custo_cents").is("desfeito_em", null).gte("data", de).lte("data", ate).limit(20000),
    sb.from("fin_lancamentos").select("tipo, valor_cents, estornado_em").gte("data", de).lte("data", ate).limit(20000),
  ]);
  for (const r of [pag, lotes, cons, lanc]) if (r.error) throw new Error(r.error.message);
  type Pg = { valor_cents: number; conta: { tipo: "receber" | "pagar"; origem: "manual" | "venda" | "compra" } | null };
  return {
    vendas,
    pagamentos: ((pag.data ?? []) as unknown as Pg[])
      .filter((p) => p.conta)
      .map((p) => ({ tipo: p.conta!.tipo, origem: p.conta!.origem, valorCents: Number(p.valor_cents) })),
    compras: (lotes.data ?? []).map((l) => ({ custoCents: Number(l.custo_total_cents), aPrazo: l.pagamento === "prazo" })),
    consumoCustoCents: (cons.data ?? []).reduce((s, c) => s + Number(c.custo_cents), 0),
    lancamentos: (lanc.data ?? []).map((l) => ({ tipo: l.tipo as "entrada" | "saida" | "transferencia", valorCents: Number(l.valor_cents), estornado: !!l.estornado_em })),
  };
}
