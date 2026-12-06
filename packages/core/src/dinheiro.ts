import type { Cents } from "./money";

/**
 * Divide o faturamento em duas partes que NUNCA se misturam:
 * - do fornecedor: o custo real das gramas que saíram (reservar para pagar/repor);
 * - seu lucro: o que sobra, e só isso pode ser gasto.
 * As frações (pontos-base, 10000 = 100%) são para desenhar a barra; somam 10000 quando há faturamento.
 */
export interface DivisaoFaturamento {
  faturamentoCents: Cents;
  fornecedorCents: Cents;
  lucroCents: Cents;
  /** Parte do fornecedor na barra (0–10000). Com prejuízo, a barra é toda do fornecedor. */
  fornecedorBps: number;
  lucroBps: number;
  prejuizo: boolean;
}

export function dividirFaturamento(faturamentoCents: Cents, custoCents: Cents): DivisaoFaturamento {
  const lucroCents = faturamentoCents - custoCents;
  if (faturamentoCents <= 0) {
    return { faturamentoCents, fornecedorCents: custoCents, lucroCents, fornecedorBps: 0, lucroBps: 0, prejuizo: lucroCents < 0 };
  }
  const fornecedorBps = Math.min(10000, Math.max(0, Math.round((custoCents * 10000) / faturamentoCents)));
  return {
    faturamentoCents,
    fornecedorCents: custoCents,
    lucroCents,
    fornecedorBps,
    lucroBps: 10000 - fornecedorBps,
    prejuizo: lucroCents < 0,
  };
}
