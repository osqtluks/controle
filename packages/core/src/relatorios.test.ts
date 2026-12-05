import { describe, expect, it } from "vitest";
import {
  chavesDoPeriodo,
  resumoPainel,
  diasAteAcabar,
  idadeDasDividas,
  periodoDe,
  projecaoMes,
  rankingClientes,
  rankingProdutos,
  resumir,
  serie,
  variacaoBps,
  type VendaRel,
} from "./relatorios";

const v = (data: string, total: number, custo: number, extra: Partial<VendaRel> = {}): VendaRel => ({
  data,
  clienteId: "c1",
  totalCents: total,
  freteCents: 0,
  custoCents: custo,
  descontoCents: 0,
  brinde: false,
  tipo: "normal",
  fiado: false,
  itens: [{ produtoId: "p1", produto: "Flor", dg: 30, totalCents: total, custoCents: custo }],
  ...extra,
});

describe("período", () => {
  it("este mês compara com o mesmo trecho do mês passado", () => {
    const p = periodoDe("mes", "2026-11-30");
    expect(p).toMatchObject({ de: "2026-11-01", ate: "2026-11-30", antDe: "2026-10-01", antAte: "2026-10-30", gran: "dia" });
  });
  it("7 dias compara com os 7 anteriores", () => {
    expect(periodoDe("7d", "2026-11-30")).toMatchObject({ de: "2026-11-24", antDe: "2026-11-17", antAte: "2026-11-23", dias: 7 });
  });
  it("granularidade por tamanho", () => {
    expect(periodoDe("3m", "2026-11-30").gran).toBe("semana");
    expect(periodoDe("12m", "2026-11-30").gran).toBe("mes");
    expect(chavesDoPeriodo({ de: "2026-11-01", ate: "2026-11-30", gran: "semana" })[0]).toBe("2026-10-26");
  });
});

describe("resumo e rankings", () => {
  const vs = [v("2026-11-02", 10000, 6000), v("2026-11-03", 20000, 12000, { clienteId: "c2", freteCents: 1500 }), v("2026-11-03", 0, 2000, { brinde: true })];
  it("brinde fica fora do faturamento e lucro", () => {
    const r = resumir(vs);
    expect(r).toMatchObject({ faturamentoCents: 30000, lucroCents: 12000, margemBps: 4000, vendas: 2, clientes: 2, freteCents: 1500, brindes: 1, custoBrindesCents: 2000 });
  });
  it("série por dia inclui dias sem venda", () => {
    const s = serie(vs, { de: "2026-11-01", ate: "2026-11-03", gran: "dia" });
    expect(s.map((x) => x.faturamentoCents)).toEqual([0, 10000, 20000]);
  });
  it("rankings", () => {
    expect(rankingProdutos(vs)[0]).toMatchObject({ faturamentoCents: 30000, dg: 60, vendas: 2, margemBps: 4000 });
    expect(rankingClientes(vs).map((c) => c.clienteId)).toEqual(["c2", "c1"]);
  });
  it("variação", () => {
    expect(variacaoBps(11000, 10000)).toBe(1000);
    expect(variacaoBps(5, 0)).toBeNull();
  });
});

describe("previsão", () => {
  it("projeção do mês pela média dos últimos 28 dias", () => {
    const d = new Map([["2026-11-10", 28000], ["2026-11-20", 28000]]);
    const p = projecaoMes(d, "2026-11-28");
    expect(p).toMatchObject({ feitoCents: 56000, mediaDiaCents: 2000, diasRestantes: 2, projetadoCents: 60000 });
  });
  it("dias até acabar", () => {
    expect(diasAteAcabar(300, 300, 30)).toBe(30);
    expect(diasAteAcabar(300, 0, 30)).toBeNull();
    expect(diasAteAcabar(0, 10, 30)).toBe(0);
  });
  it("idade das dívidas", () => {
    const r = idadeDasDividas([{ restanteCents: 100, vencimento: "2026-11-30" }, { restanteCents: 50, vencimento: "2026-11-01" }, { restanteCents: 20, vencimento: null }], "2026-11-30");
    expect(r.find((x) => x.faixa === "hoje")!.cents).toBe(100);
    expect(r.find((x) => x.faixa === "8_30")!.cents).toBe(50);
    expect(r.find((x) => x.faixa === "a_vencer")!.cents).toBe(20);
  });
});

describe("resumoPainel", () => {
  const v = (dia: string, total: number, custo = 0) => ({ dia, totalCents: total, custoCents: custo });
  const r = resumoPainel(
    [v("2026-03-31", 100), v("2026-03-01", 50), v("2026-03-29", 70), v("2026-02-28", 40, 10), v("2026-02-27", 1), v("2026-03-24", 5), v("2026-03-23", 9)],
    "2026-03-31",
  );
  it("separa hoje, ontem, 7 dias e a semana anterior", () => {
    expect(r.hoje).toEqual({ faturamentoCents: 100, lucroCents: 100, vendas: 1 });
    expect(r.ontem.vendas).toBe(0);
    expect(r.semana.faturamentoCents).toBe(170); // 25..31
    expect(r.semanaAnterior.faturamentoCents).toBe(14); // 18..24
  });
  it("mês anterior até o mesmo dia não passa do fim do mês curto", () => {
    expect(r.mes.faturamentoCents).toBe(234);
    expect(r.mesAnteriorAteHoje).toEqual({ faturamentoCents: 41, lucroCents: 31, vendas: 2 });
  });
});
