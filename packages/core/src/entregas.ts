import type { Cents } from "./money";

/**
 * Preço especial: custo real (FIFO) + uma margem fixa, sem tabela de faixas.
 * Colaborador compra com +5%; entregador recebe em produto com +10%.
 * Cada pessoa pode ter a margem dela; sem margem própria, vale o padrão.
 */
export const MARGEM_COLABORADOR_BPS = 500;
export const MARGEM_ENTREGADOR_BPS = 1000;

/** Avisos de entrega/retirada pendente: de quantos em quantos minutos. */
export const AVISO_ENTREGA_MIN = 10;

export type Flag = "colaborador" | "entregador";

export function precoCustoMais(custo: Cents, bps: number): Cents {
  if (custo < 0 || bps < 0) throw new Error("custo ou margem inválidos");
  return Math.round((custo * (10000 + bps)) / 10000);
}

/** Lucro da entrega em si: o que o cliente pagou de frete − o que o entregador cobrou. */
export function lucroEntrega(freteCliente: Cents, custoEntregador: Cents): Cents {
  return freteCliente - custoEntregador;
}

/**
 * Pagamento ao entregador: abate a dívida (contas mais antigas primeiro);
 * o que sobrar vira crédito para as próximas entregas.
 */
export function aplicarPagamentoEntregador(dividas: readonly Cents[], valor: Cents): { abatido: Cents[]; credito: Cents } {
  let resto = valor;
  const abatido = dividas.map((d) => {
    const x = Math.min(resto, Math.max(0, d));
    resto -= x;
    return x;
  });
  return { abatido, credito: resto };
}
