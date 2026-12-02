import { describe, expect, it } from "vitest";
import { avaliarPromocoes, descreverPromo, motivoInelegivel, type ContextoPromo, type ItemPromo, type Promocao } from "./promocoes";

const base: Omit<Promocao, "id" | "nome" | "classe" | "valor"> = {
  ativa: true,
  alvo: { tipo: "todos" },
  minimo: { tipo: "nenhum" },
  clientes: { tipo: "todos" },
  inicio: null,
  fim: null,
  dias: [],
  horaDe: null,
  horaAte: null,
  limiteTotal: null,
  limitePorCliente: null,
  combina: { produtos: false, pedido: false, frete: true },
  prioridade: 10,
};
const promo = (id: string, p: Partial<Promocao> & Pick<Promocao, "classe" | "valor">): Promocao => ({ ...base, id, nome: id, ...p });

const ctx = (c: Partial<ContextoPromo> = {}): ContextoPromo => ({
  dia: "2026-12-05",
  diaSemana: 6,
  hora: "20:00",
  cliente: { id: "cli", comprasAntes: 3, diasSemComprar: 10, comprasNoMes: 1, flags: [] },
  usos: {},
  freteCents: 1500,
  ...c,
});

const itens: ItemPromo[] = [
  { chave: "a", produtoId: "p1", categoria: "Ouro", dg: 300, totalCents: 28500, descontoManual: false },
  { chave: "b", produtoId: "p2", categoria: "Clássica", dg: 500, totalCents: 17500, descontoManual: false },
];

describe("avaliarPromocoes", () => {
  it("percentual em todos os produtos", () => {
    const r = avaliarPromocoes([promo("dez", { classe: "produtos", valor: { tipo: "percent", bps: 1000 } })], itens, ctx());
    expect(r.porItem).toEqual({ a: 2850, b: 1750 });
    expect(r.descontoItensCents).toBe(4600);
  });

  it("alvo por categoria e por produto", () => {
    const cat = promo("cat", { classe: "produtos", valor: { tipo: "percent", bps: 2000 }, alvo: { tipo: "categorias", nomes: ["ouro"] } });
    expect(avaliarPromocoes([cat], itens, ctx()).porItem).toEqual({ a: 5700 });
    const prod = promo("prod", { classe: "produtos", valor: { tipo: "fixo", cents: 1000 }, alvo: { tipo: "produtos", ids: ["p2"] } });
    expect(avaliarPromocoes([prod], itens, ctx()).porItem).toEqual({ b: 1000 });
  });

  it("item com desconto manual não recebe promoção de produto", () => {
    const comManual = [{ ...itens[0]!, descontoManual: true }, itens[1]!];
    const r = avaliarPromocoes([promo("dez", { classe: "produtos", valor: { tipo: "percent", bps: 1000 } })], comManual, ctx());
    expect(r.porItem).toEqual({ b: 1750 });
  });

  it("novo preço por grama nunca aumenta o preço", () => {
    const barato = promo("pg", { classe: "produtos", valor: { tipo: "porGrama", centsPorGrama: 5000 } });
    // a: 3 g a R$ 50/g = 15000 (era 28500) → 13500 off; b: 5 g a R$ 50/g = 25000 > 17500 → nada (não encarece)
    expect(avaliarPromocoes([barato], itens, ctx()).porItem).toEqual({ a: 13500 });
    const caro = promo("pg2", { classe: "produtos", valor: { tipo: "porGrama", centsPorGrama: 99900 } });
    expect(avaliarPromocoes([caro], itens, ctx()).descontoItensCents).toBe(0);
  });

  it("leve X ganhe Y (gramas grátis)", () => {
    const lg = promo("lg", { classe: "produtos", valor: { tipo: "leveGanhe", compraDg: 200, ganhaDg: 100, bps: 10000 } });
    // item a: 3 g → 1 grupo de (2+1) → 1 g grátis de 28500/3 g = 9500
    expect(avaliarPromocoes([lg], [itens[0]!], ctx()).porItem).toEqual({ a: 9500 });
  });

  it("pedido: valor fixo dividido entre os itens, respeitando mínimo em valor", () => {
    const ped = promo("ped", { classe: "pedido", valor: { tipo: "fixo", cents: 4600 }, minimo: { tipo: "valor", cents: 40000 } });
    const r = avaliarPromocoes([ped], itens, ctx());
    expect(r.descontoItensCents).toBe(4600);
    expect((r.porItem.a ?? 0) + (r.porItem.b ?? 0)).toBe(4600);
    const alto = promo("alto", { classe: "pedido", valor: { tipo: "fixo", cents: 1000 }, minimo: { tipo: "valor", cents: 99999 } });
    const r2 = avaliarPromocoes([alto], itens, ctx());
    expect(r2.aplicadas).toEqual([]);
    expect(r2.quase[0]?.motivo).toMatch(/faltam R\$/);
  });

  it("mínimo em gramas avisa quanto falta", () => {
    const g = promo("g", { classe: "produtos", valor: { tipo: "percent", bps: 500 }, minimo: { tipo: "gramas", dg: 1000 } });
    const r = avaliarPromocoes([g], itens, ctx());
    expect(r.aplicadas).toEqual([]);
    expect(r.quase).toEqual([{ id: "g", nome: "g", motivo: "faltam 2 g" }]);
  });

  it("frete grátis combina e entra no total", () => {
    const f = promo("frete", { classe: "frete", valor: { tipo: "freteGratis" }, combina: { produtos: true, pedido: true, frete: false } });
    const d = promo("dez", { classe: "produtos", valor: { tipo: "percent", bps: 1000 } });
    const r = avaliarPromocoes([f, d], itens, ctx());
    expect(r.freteGratis).toBe(true);
    expect(r.aplicadas.map((a) => a.id).sort()).toEqual(["dez", "frete"]);
  });

  it("entre duas que não combinam, fica a que dá mais desconto", () => {
    const p10 = promo("p10", { classe: "produtos", valor: { tipo: "percent", bps: 1000 } });
    const ped = promo("ped", { classe: "pedido", valor: { tipo: "fixo", cents: 6000 } });
    const r = avaliarPromocoes([p10, ped], itens, ctx());
    expect(r.aplicadas.map((a) => a.id)).toEqual(["ped"]);
    expect(r.descontoItensCents).toBe(6000);
  });

  it("produtos + pedido combinam quando as duas permitem (pedido calcula sobre o já descontado)", () => {
    const p10 = promo("p10", { classe: "produtos", valor: { tipo: "percent", bps: 1000 }, combina: { produtos: false, pedido: true, frete: true } });
    const ped = promo("ped", { classe: "pedido", valor: { tipo: "percent", bps: 1000 }, combina: { produtos: true, pedido: false, frete: true } });
    const r = avaliarPromocoes([p10, ped], itens, ctx());
    // 46000 → -4600 = 41400 → -10% = 4140 → total 8740
    expect(r.descontoItensCents).toBe(8740);
  });

  it("nunca deixa item negativo", () => {
    const enorme = promo("x", { classe: "produtos", valor: { tipo: "fixo", cents: 999999 } });
    const r = avaliarPromocoes([enorme], itens, ctx());
    expect(r.porItem).toEqual({ a: 28500, b: 17500 });
  });
});

describe("quem pode usar e quando", () => {
  const p = (c: Partial<Promocao>) => promo("p", { classe: "produtos", valor: { tipo: "percent", bps: 1000 }, ...c });
  it("agenda: datas, dias e horário (inclusive atravessando a meia-noite)", () => {
    expect(motivoInelegivel(p({ inicio: "2026-12-10" }), ctx())).toBe("ainda não começou");
    expect(motivoInelegivel(p({ fim: "2026-12-01" }), ctx())).toBe("já terminou");
    expect(motivoInelegivel(p({ dias: [1, 2] }), ctx())).toBe("não vale hoje");
    expect(motivoInelegivel(p({ horaDe: "18:00", horaAte: "22:00" }), ctx())).toBeNull();
    expect(motivoInelegivel(p({ horaDe: "22:00", horaAte: "02:00" }), ctx({ hora: "01:30" }))).toBeNull();
    expect(motivoInelegivel(p({ horaDe: "22:00", horaAte: "02:00" }), ctx({ hora: "12:00" }))).toMatch(/só das/);
  });
  it("clientes: novos, sumidos, Nª compra, marcação, escolhidos", () => {
    expect(motivoInelegivel(p({ clientes: { tipo: "novos" } }), ctx())).toBe("só na primeira compra");
    expect(motivoInelegivel(p({ clientes: { tipo: "sumidos", dias: 30 } }), ctx())).toMatch(/sumiu/);
    expect(motivoInelegivel(p({ clientes: { tipo: "nCompraMes", n: 2 } }), ctx())).toBeNull();
    expect(motivoInelegivel(p({ clientes: { tipo: "marcacao", flag: "colaborador" } }), ctx())).toMatch(/colaborador/);
    expect(motivoInelegivel(p({ clientes: { tipo: "pessoas", ids: ["cli"] } }), ctx())).toBeNull();
    expect(motivoInelegivel(p({ clientes: { tipo: "pessoas", ids: ["outro"] } }), ctx({ cliente: null }))).toMatch(/escolhidos/);
  });
  it("limites de uso e brinde", () => {
    expect(motivoInelegivel(p({ limiteTotal: 5 }), ctx({ usos: { p: { total: 5, doCliente: 0 } } }))).toBe("esgotou");
    expect(motivoInelegivel(p({ limitePorCliente: 1 }), ctx({ usos: { p: { total: 2, doCliente: 1 } } }))).toBe("cliente já usou");
    expect(motivoInelegivel(p({}), ctx({ brinde: true }))).toMatch(/brinde/);
    expect(motivoInelegivel(p({ ativa: false }), ctx())).toBe("desativada");
  });
});

describe("descreverPromo", () => {
  it("texto curto", () => {
    expect(descreverPromo({ classe: "produtos", valor: { tipo: "percent", bps: 1000 }, alvo: { tipo: "todos" }, minimo: { tipo: "gramas", dg: 500 } })).toBe(
      "10% off em tudo a partir de 5 g",
    );
    expect(descreverPromo({ classe: "frete", valor: { tipo: "freteGratis" }, alvo: { tipo: "todos" }, minimo: { tipo: "nenhum" } })).toBe("frete grátis");
  });
});
