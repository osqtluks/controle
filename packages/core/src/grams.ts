import type { Cents } from "./money";

/**
 * Peso é SEMPRE inteiro em CENTIGRAMAS: 1 unidade = 0,01 g, a precisão da balança.
 * 3,5 g = 350; 71,38 g = 7138. Preço é em centavos POR GRAMA.
 * O tipo e as colunas mantêm o nome histórico `Dg`/`_dg` (era decigrama até 02/12/2026).
 */
export type Dg = number;

export const DG_POR_GRAMA = 100;

export function gramsToDg(g: number): Dg {
  return Math.round(g * DG_POR_GRAMA);
}

export function dgToGrams(dg: Dg): number {
  return dg / DG_POR_GRAMA;
}

/** 350 → "3,5 g" ; 1200 → "12 g" ; 7138 → "71,38 g" */
export function formatGrams(dg: Dg): string {
  const g = dgToGrams(dg);
  return `${g.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} g`;
}

/** "3,5" | "3.5" | "71,38g" → 350 / 7138. Rejeita mais de 2 casas decimais. */
export function parseGrams(texto: string): Dg | null {
  const s = texto.replace(/\s|g$/gi, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return gramsToDg(Number(s));
}

/** Valor de `dg` centigramas a `centsPerGram` centavos/grama, arredondado ao centavo. */
export function priceFor(dg: Dg, centsPerGram: Cents): Cents {
  return Math.round((dg * centsPerGram) / DG_POR_GRAMA);
}
