import type { Cents } from "./money";
import { dividirFaturamento, type DivisaoFaturamento } from "./dinheiro";
import { resumir, type Resumo, type VendaRel } from "./relatorios";

/** Pagamento de conta feito no mês (estornados já ficam de fora). */
export interface PagamentoMes {
  tipo: "receber" | "pagar";
  origem: "manual" | "venda" | "compra";
  valorCents: Cents;
}

/** Lançamento de Finanças do mês (pessoal). Transferência não é entrada nem saída. */
export interface LancamentoMes {
  tipo: "entrada" | "saida" | "transferencia";
  valorCents: Cents;
  estornado: boolean;
}

export interface Fechamento {
  vendas: Resumo;
  /** Faturamento dividido em "do fornecedor" e "seu lucro" (sem brindes, como todo somatório de vendas). */
  divisao: DivisaoFaturamento;
  /** Custo do que saiu do estoque SEM venda (brindes + consumo próprio): também é do fornecedor. */
  saiuSemVendaCents: Cents;
  brindesCustoCents: Cents;
  consumoCustoCents: Cents;
  /** Dinheiro que de fato entrou/saiu pelas contas no mês. */
  recebidoClientesCents: Cents;
  pagoFornecedoresCents: Cents;
  pagoOutrasCents: Cents;
  /** Estoque comprado no mês (lotes), e quanto disso ficou a prazo. */
  comprasCents: Cents;
  comprasAPrazoCents: Cents;
  pessoal: { entradasCents: Cents; saidasCents: Cents; saldoCents: Cents };
}

export function fechamentoDoMes(e: {
  vendas: readonly VendaRel[];
  pagamentos: readonly PagamentoMes[];
  consumoCustoCents: Cents;
  compras: readonly { custoCents: Cents; aPrazo: boolean }[];
  lancamentos: readonly LancamentoMes[];
}): Fechamento {
  const vendas = resumir(e.vendas);
  const soma = (xs: readonly { valorCents: Cents }[]) => xs.reduce((s, x) => s + x.valorCents, 0);
  const validos = e.lancamentos.filter((l) => !l.estornado);
  const entradas = soma(validos.filter((l) => l.tipo === "entrada"));
  const saidas = soma(validos.filter((l) => l.tipo === "saida"));
  return {
    vendas,
    divisao: dividirFaturamento(vendas.faturamentoCents, vendas.custoCents),
    saiuSemVendaCents: vendas.custoBrindesCents + e.consumoCustoCents,
    brindesCustoCents: vendas.custoBrindesCents,
    consumoCustoCents: e.consumoCustoCents,
    recebidoClientesCents: soma(e.pagamentos.filter((p) => p.tipo === "receber")),
    pagoFornecedoresCents: soma(e.pagamentos.filter((p) => p.tipo === "pagar" && p.origem === "compra")),
    pagoOutrasCents: soma(e.pagamentos.filter((p) => p.tipo === "pagar" && p.origem !== "compra")),
    comprasCents: e.compras.reduce((s, c) => s + c.custoCents, 0),
    comprasAPrazoCents: e.compras.filter((c) => c.aPrazo).reduce((s, c) => s + c.custoCents, 0),
    pessoal: { entradasCents: entradas, saidasCents: saidas, saldoCents: entradas - saidas },
  };
}
