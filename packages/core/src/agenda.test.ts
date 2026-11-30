import { describe, expect, it } from "vitest";
import { aniversarioNoAno, gradeDoMes, mesAnterior, mesSeguinte, ocorrencias, proximaData } from "./agenda";

describe("agenda", () => {
  it("próxima data por repetição", () => {
    expect(proximaData("2026-11-30", "nao")).toBeNull();
    expect(proximaData("2026-11-30", "diario")).toBe("2026-12-01");
    expect(proximaData("2026-11-30", "semanal")).toBe("2026-12-07");
    expect(proximaData("2026-01-31", "mensal")).toBe("2026-02-28");
    expect(proximaData("2024-02-29", "anual")).toBe("2025-02-28");
  });

  it("ocorrências no intervalo, sem escorregar o dia no mensal", () => {
    expect(ocorrencias("2026-01-31", "mensal", "2026-01-01", "2026-04-30")).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
    expect(ocorrencias("2026-11-02", "semanal", "2026-11-20", "2026-12-07")).toEqual(["2026-11-23", "2026-11-30", "2026-12-07"]);
    expect(ocorrencias("2026-11-02", "nao", "2026-11-01", "2026-11-30")).toEqual(["2026-11-02"]);
    expect(ocorrencias("2026-12-02", "diario", "2026-11-01", "2026-11-30")).toEqual([]);
  });

  it("grade do mês começa na segunda e fecha semanas", () => {
    const g = gradeDoMes("2026-11"); // 01/11/2026 é domingo
    expect(g[0]).toEqual({ data: "2026-10-26", doMes: false });
    expect(g.length % 7).toBe(0);
    expect(g.at(-1)!.data).toBe("2026-12-06");
    expect(g.filter((d) => d.doMes)).toHaveLength(30);
    expect(mesAnterior("2026-01")).toBe("2025-12");
    expect(mesSeguinte("2026-12")).toBe("2027-01");
  });

  it("aniversário de 29/02", () => {
    expect(aniversarioNoAno("1990-02-29", 2026)).toBe("2026-02-28");
    expect(aniversarioNoAno("1990-02-29", 2028)).toBe("2028-02-29");
    expect(aniversarioNoAno("1990-07-15", 2026)).toBe("2026-07-15");
  });
});
