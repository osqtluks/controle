import { describe, expect, it } from "vitest";
import { aplicarPagamentoEntregador, lucroEntrega, precoCustoMais } from "./entregas";

describe("entregas", () => {
  it("preço = custo + margem", () => {
    expect(precoCustoMais(10000, 500)).toBe(10500);
    expect(precoCustoMais(3333, 1000)).toBe(3666);
  });
  it("lucro da entrega", () => {
    expect(lucroEntrega(2000, 1500)).toBe(500);
    expect(lucroEntrega(0, 1500)).toBe(-1500);
  });
  it("pagamento abate da mais antiga e sobra vira crédito", () => {
    expect(aplicarPagamentoEntregador([1500, 2000], 2500)).toEqual({ abatido: [1500, 1000], credito: 0 });
    expect(aplicarPagamentoEntregador([1500], 4000)).toEqual({ abatido: [1500], credito: 2500 });
  });
});
