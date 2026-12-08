import { describe, expect, it } from "vitest";
import { proximoEvento, type HorarioTomada } from "./tomadas";

const ciclo = (id: string, liga: string, desliga: string): HorarioTomada[] => [
  { tomadaId: id, hora: liga, ligar: true, dias: "1111111", data: null },
  { tomadaId: id, hora: desliga, ligar: false, dias: "1111111", data: null },
];

describe("proximoEvento", () => {
  const todos = [...ciclo("a", "00:30", "12:30"), ...ciclo("b", "00:30", "12:30")];

  it("junta as tomadas que mudam no mesmo minuto", () => {
    expect(proximoEvento(todos, "2026-12-08", "10:00")).toEqual({ dia: "2026-12-08", hora: "12:30", ligar: false, tomadaIds: ["a", "b"] });
  });

  it("depois do último do dia, vai para amanhã", () => {
    expect(proximoEvento(todos, "2026-12-08", "12:30")).toMatchObject({ dia: "2026-12-09", hora: "00:30", ligar: true });
  });

  it("respeita os dias da semana (domingo → sábado)", () => {
    // 2026-12-08 é terça; só aos sábados
    const sab: HorarioTomada[] = [{ tomadaId: "a", hora: "08:00", ligar: true, dias: "0000001", data: null }];
    expect(proximoEvento(sab, "2026-12-08", "09:00")?.dia).toBe("2026-12-12");
  });

  it("uma vez só, na data", () => {
    const uma: HorarioTomada[] = [{ tomadaId: "a", hora: "18:00", ligar: true, dias: "0000000", data: "2026-12-10" }];
    expect(proximoEvento(uma, "2026-12-08", "09:00")).toMatchObject({ dia: "2026-12-10", hora: "18:00" });
    expect(proximoEvento(uma, "2026-12-11", "09:00")).toBeNull();
  });

  it("sem horários", () => {
    expect(proximoEvento([], "2026-12-08", "09:00")).toBeNull();
  });
});
