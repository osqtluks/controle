import { describe, expect, it } from "vitest";
import { resumoFinancas, saldoCarteira, situacaoOrcamento, type Lancamento } from "./financas";

const l = (id: string, tipo: Lancamento["tipo"], valor: number, data: string, extra: Partial<Lancamento> = {}): Lancamento => ({
  id,
  tipo,
  carteiraId: "banco",
  destinoId: null,
  categoriaId: "c",
  valorCents: valor,
  data,
  estornado: false,
  ...extra,
});

describe("finanças", () => {
  const ls = [
    l("1", "entrada", 100000, "2026-11-01"),
    l("2", "saida", 30000, "2026-11-02", { categoriaId: "mercado" }),
    l("3", "transferencia", 20000, "2026-11-03", { destinoId: "dinheiro", categoriaId: null }),
    l("4", "saida", 5000, "2026-11-04", { carteiraId: "dinheiro", categoriaId: "mercado" }),
    l("5", "saida", 99999, "2026-11-05", { estornado: true }),
  ];
  it("saldo por carteira com transferência e estorno", () => {
    expect(saldoCarteira(0, ls, "banco")).toBe(50000);
    expect(saldoCarteira(1000, ls, "dinheiro")).toBe(16000);
    expect(saldoCarteira(0, ls, "banco", "2026-11-01")).toBe(100000);
  });
  it("resumo ignora transferência e estornados", () => {
    const r = resumoFinancas(ls, "2026-11-01", "2026-11-30");
    expect(r).toMatchObject({ entradasCents: 100000, saidasCents: 35000, resultadoCents: 65000 });
    expect(r.porCategoria.find((c) => c.categoriaId === "mercado")).toMatchObject({ cents: 35000, n: 2 });
  });
  it("orçamento", () => {
    expect(situacaoOrcamento(500, null)).toBe("sem");
    expect(situacaoOrcamento(700, 1000)).toBe("ok");
    expect(situacaoOrcamento(850, 1000)).toBe("atencao");
    expect(situacaoOrcamento(1100, 1000)).toBe("estourou");
  });
});
