import { describe, expect, it } from "vitest";
import { calcularItem, desempenho, potencialDoEstoque } from "./index";

const tabela = [
  { minDg: 300, precoCents: 10000 },
  { minDg: 1000, precoCents: 9500 },
  { minDg: 3000, precoCents: 8500 },
]; // 3 g+ R$ 100 · 10 g+ R$ 95 · 30 g+ R$ 85

describe("item de venda", () => {
  it("escolhe a faixa pela quantidade", () => {
    expect(calcularItem(350, tabela, { kind: "none" })).toMatchObject({ faixaMinDg: 300, totalCents: 35000 });
    expect(calcularItem(1000, tabela, { kind: "none" })).toMatchObject({ faixaMinDg: 1000, totalCents: 95000 });
    expect(calcularItem(3000, tabela, { kind: "none" })).toMatchObject({ faixaMinDg: 3000, totalCents: 255000 });
  });
  it("aplica desconto sobre o preço da faixa", () => {
    const i = calcularItem(500, tabela, { kind: "percent", bps: 1000 }); // 5 g, 10%
    expect(i).toEqual({ faixaMinDg: 300, precoListaPorGrama: 10000, subtotalCents: 50000, descontoCents: 5000, totalCents: 45000, acrescimoCents: 0 });
    expect(calcularItem(500, tabela, { kind: "perGram", centsPerGram: 9000 }).totalCents).toBe(45000);
    // 15 g a R$ 120/g combinado: R$ 1.800, mesmo com a tabela mais barata
    const acima = calcularItem(1500, [{ minDg: 300, precoCents: 10000 }, { minDg: 1500, precoCents: 8000 }], { kind: "perGram", centsPerGram: 12000 });
    expect(acima).toMatchObject({ precoListaPorGrama: 8000, subtotalCents: 180000, descontoCents: 0, totalCents: 180000, acrescimoCents: 60000 });
    expect(calcularItem(500, tabela, { kind: "fixed", cents: 2000 }).totalCents).toBe(48000);
  });
});

describe("desempenho", () => {
  it("lucro, margem e quanto do investido já voltou", () => {
    expect(desempenho(650000, 390000, 975000)).toEqual({ lucroCents: 260000, margemBps: 4000, recuperadoBps: 6667 });
    expect(desempenho(0, 0, 0)).toEqual({ lucroCents: 0, margemBps: null, recuperadoBps: null });
  });
  it("potencial do estoque restante", () => {
    expect(potencialDoEstoque(15000, tabela)).toEqual({ minCents: 1275000, maxCents: 1500000 });
  });
});

import { descontoGeral, ratear } from "./index";

describe("desconto geral e rateio", () => {
  it("aplica a % sobre a soma", () => {
    expect(descontoGeral(228700, 500)).toBe(11435);
    expect(descontoGeral(1000, 0)).toBe(0);
  });
  it("rateia proporcional e fecha o centavo", () => {
    const r = ratear([231200, 47500], 13935);
    expect(r.reduce((s, v) => s + v, 0)).toBe(13935);
    expect(r).toEqual([11560, 2375]);
    expect(ratear([1, 1, 1], 2)).toEqual([1, 1, 0]);
    expect(ratear([0, 0], 10)).toEqual([0, 0]);
  });
});
