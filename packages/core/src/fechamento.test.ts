import { describe, expect, it } from "vitest";
import { fechamentoDoMes } from "./fechamento";
import type { VendaRel } from "./relatorios";

const venda = (total: number, custo: number, extra: Partial<VendaRel> = {}): VendaRel => ({
  data: "2026-11-10",
  clienteId: "c1",
  totalCents: total,
  freteCents: 0,
  custoCents: custo,
  descontoCents: 0,
  brinde: false,
  tipo: "normal",
  fiado: false,
  itens: [],
  ...extra,
});

describe("fechamentoDoMes", () => {
  const f = fechamentoDoMes({
    vendas: [venda(100_00, 60_00), venda(50_00, 20_00), venda(0, 5_00, { brinde: true })],
    pagamentos: [
      { tipo: "receber", origem: "venda", valorCents: 30_00 },
      { tipo: "pagar", origem: "compra", valorCents: 40_00 },
      { tipo: "pagar", origem: "manual", valorCents: 10_00 },
    ],
    consumoCustoCents: 3_00,
    compras: [
      { custoCents: 200_00, aPrazo: true },
      { custoCents: 50_00, aPrazo: false },
    ],
    lancamentos: [
      { tipo: "entrada", valorCents: 1000_00, estornado: false },
      { tipo: "saida", valorCents: 300_00, estornado: false },
      { tipo: "saida", valorCents: 999_00, estornado: true },
      { tipo: "transferencia", valorCents: 100_00, estornado: false },
    ],
  });

  it("separa faturamento em fornecedor e lucro, sem brinde", () => {
    expect(f.divisao).toMatchObject({ faturamentoCents: 150_00, fornecedorCents: 80_00, lucroCents: 70_00 });
  });

  it("brinde e consumo contam como saída sem venda (custo do fornecedor)", () => {
    expect(f).toMatchObject({ brindesCustoCents: 5_00, consumoCustoCents: 3_00, saiuSemVendaCents: 8_00 });
  });

  it("separa o que foi pago a fornecedor do resto", () => {
    expect(f).toMatchObject({ recebidoClientesCents: 30_00, pagoFornecedoresCents: 40_00, pagoOutrasCents: 10_00 });
  });

  it("compras do mês e quanto ficou a prazo", () => {
    expect(f).toMatchObject({ comprasCents: 250_00, comprasAPrazoCents: 200_00 });
  });

  it("pessoal ignora estornados e transferências", () => {
    expect(f.pessoal).toEqual({ entradasCents: 1000_00, saidasCents: 300_00, saldoCents: 700_00 });
  });
});
