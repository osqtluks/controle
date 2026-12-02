import { describe, expect, it } from "vitest";
import { faixaPacote, subtotalNaFaixa } from "./tiers";
import { calcularItem } from "./venda";

describe("preço por pacote", () => {
  const tabela = [faixaPacote(300, 25500), faixaPacote(900, 91000)]; // 3G $255 · 9G $910
  it("o pacote sai redondo", () => {
    expect(calcularItem(900, tabela, { kind: "none" }).totalCents).toBe(91000);
    expect(calcularItem(300, tabela, { kind: "none" }).totalCents).toBe(25500);
  });
  it("preço por grama é só referência", () => {
    expect(tabela[1]!.precoCents).toBe(10111);
  });
  it("entre pacotes é proporcional à faixa", () => {
    expect(calcularItem(600, tabela, { kind: "none" }).totalCents).toBe(51000); // 6 g na faixa de 3 g = 2 × 255
    expect(subtotalNaFaixa(1200, tabela[1]!)).toBe(121333); // 12 g na faixa de 9 g
  });
  it("abaixo do primeiro pacote, proporcional ao primeiro", () => {
    expect(calcularItem(100, tabela, { kind: "none" }).totalCents).toBe(8500);
  });
  it("desconto em % aplica sobre o pacote", () => {
    expect(calcularItem(900, tabela, { kind: "percent", bps: 1000 }).totalCents).toBe(81900);
  });
});
