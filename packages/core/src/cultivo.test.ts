import { describe, expect, it } from "vitest";
import { areasPorGrupo, areaUniao, avaliarVpd, contornoUniao, dli, diluicao, ecParaPpm, formatArea, ppmParaEc, semanaDe, vpd } from "./cultivo";

const r = (id: string, x: number, y: number, w: number, h: number, grupo = id) => ({ id, x, y, w, h, grupo });

describe("cultivo", () => {
  it("semana de vida", () => {
    expect(semanaDe("2026-11-01", "2026-11-01")).toEqual({ dias: 1, semana: 1 });
    expect(semanaDe("2026-11-01", "2026-11-08")).toEqual({ dias: 8, semana: 2 });
  });
  it("VPD", () => {
    expect(vpd(26, 60)).toBeCloseTo(1.0, 1);
    expect(avaliarVpd(1.0, "vegetativo")).toBe("ideal");
    expect(avaliarVpd(1.0, "floracao")).toBe("baixo");
    expect(avaliarVpd(1.0, "muda")).toBe("alto");
  });
  it("DLI, EC/PPM e diluição", () => {
    expect(dli(600, 18)).toBe(38.9);
    expect(ecParaPpm(1.6)).toBe(800);
    expect(ecParaPpm(1.6, 700)).toBe(1120);
    expect(ppmParaEc(800)).toBe(1.6);
    expect(diluicao(2.5, 10)).toBe(25);
  });
  it("área da união não conta sobreposição duas vezes", () => {
    // Dois 100×100 sobrepostos em 50×100 → 15.000 cm²
    expect(areaUniao([r("a", 0, 0, 100, 100), r("b", 50, 0, 100, 100)])).toBe(15000);
    // Formato em L: 120×60 + 60×60 encostado embaixo
    expect(areaUniao([r("a", 0, 0, 120, 60), r("b", 0, 60, 60, 60)])).toBe(10800);
  });
  it("contorno some com a borda interna ao mesclar", () => {
    const sozinho = contornoUniao([r("a", 0, 0, 100, 100)]);
    expect(sozinho).toHaveLength(4);
    // Dois quadrados lado a lado: a borda do meio não aparece
    const lado = contornoUniao([r("a", 0, 0, 100, 100), r("b", 100, 0, 100, 100)]);
    expect(lado.some(([x1, , x2]) => x1 === 100 && x2 === 100)).toBe(false);
  });
  it("áreas por grupo", () => {
    const g = areasPorGrupo([r("a", 0, 0, 100, 100, "g1"), r("b", 100, 0, 100, 100, "g1"), r("c", 300, 0, 60, 60, "g2")]);
    expect(g.map((x) => x.cm2)).toEqual([20000, 3600]);
    expect(formatArea(20000)).toBe("2 m²");
  });
});
