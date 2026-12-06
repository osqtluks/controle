import { describe, expect, it } from "vitest";
import { dividirFaturamento } from "./dinheiro";

describe("dividirFaturamento", () => {
  it("separa o que é do fornecedor e o que é lucro", () => {
    const d = dividirFaturamento(100_00, 60_00);
    expect(d).toMatchObject({ fornecedorCents: 60_00, lucroCents: 40_00, fornecedorBps: 6000, lucroBps: 4000, prejuizo: false });
  });

  it("as duas partes da barra somam 100% mesmo com arredondamento", () => {
    const d = dividirFaturamento(300, 100);
    expect(d.fornecedorBps + d.lucroBps).toBe(10000);
    expect(d.fornecedorBps).toBe(3333);
  });

  it("com prejuízo a barra é toda do fornecedor e o lucro fica negativo", () => {
    const d = dividirFaturamento(50_00, 70_00);
    expect(d).toMatchObject({ lucroCents: -20_00, fornecedorBps: 10000, lucroBps: 0, prejuizo: true });
  });

  it("sem faturamento não desenha barra", () => {
    expect(dividirFaturamento(0, 0)).toMatchObject({ fornecedorBps: 0, lucroBps: 0, lucroCents: 0, prejuizo: false });
  });

  it("brinde sem custo não distorce (custo zero = tudo lucro)", () => {
    expect(dividirFaturamento(80_00, 0)).toMatchObject({ fornecedorBps: 0, lucroBps: 10000 });
  });
});
