import { diasEntre, somarDias, somarMeses, type DataISO } from "./contas";

/** Repetição de lembrete. */
export type Repeticao = "nao" | "diario" | "semanal" | "mensal" | "anual";

export const ROTULO_REPETICAO: Record<Repeticao, string> = {
  nao: "Não repete",
  diario: "Todo dia",
  semanal: "Toda semana",
  mensal: "Todo mês",
  anual: "Todo ano",
};

/** n-ésima ocorrência a partir da data base (mensal/anual sem "escorregar" o dia: 31 → 30 → 31). */
export function ocorrenciaN(base: DataISO, rep: Repeticao, n: number): DataISO {
  if (rep === "nao" || n === 0) return base;
  if (rep === "diario") return somarDias(base, n);
  if (rep === "semanal") return somarDias(base, 7 * n);
  if (rep === "mensal") return somarMeses(base, n);
  return somarMeses(base, 12 * n);
}

/** Próxima data depois de `data` (para concluir um lembrete que repete). */
export function proximaData(data: DataISO, rep: Repeticao): DataISO | null {
  return rep === "nao" ? null : ocorrenciaN(data, rep, 1);
}

/** Datas em que o lembrete acontece dentro de [de, ate] (inclusive), começando em `base`. */
export function ocorrencias(base: DataISO, rep: Repeticao, de: DataISO, ate: DataISO, max = 400): DataISO[] {
  if (rep === "nao") return base >= de && base <= ate ? [base] : [];
  const out: DataISO[] = [];
  // Pula direto para perto de `de` nas repetições por dia/semana.
  let n = 0;
  if (base < de && (rep === "diario" || rep === "semanal")) {
    const passo = rep === "diario" ? 1 : 7;
    n = Math.max(0, Math.floor(diasEntre(base, de) / passo));
  }
  for (let i = 0; i < max; i++, n++) {
    const d = ocorrenciaN(base, rep, n);
    if (d > ate) break;
    if (d >= de) out.push(d);
  }
  return out;
}

export interface DiaGrade {
  data: DataISO;
  doMes: boolean;
}

/** Grade do mês (semanas de segunda a domingo), sempre com semanas completas. "2026-11" → 35 ou 42 dias. */
export function gradeDoMes(anoMes: string): DiaGrade[] {
  const primeiro = `${anoMes}-01`;
  const [a, m] = anoMes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a!, m!, 0)).toISOString().slice(0, 10);
  const dow = (d: DataISO) => (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = segunda
  const ini = somarDias(primeiro, -dow(primeiro));
  const fim = somarDias(ultimo, 6 - dow(ultimo));
  const out: DiaGrade[] = [];
  for (let d = ini; d <= fim; d = somarDias(d, 1)) out.push({ data: d, doMes: d.slice(0, 7) === anoMes });
  return out;
}

export function mesAnterior(anoMes: string): string {
  return somarMeses(`${anoMes}-01`, -1).slice(0, 7);
}

export function mesSeguinte(anoMes: string): string {
  return somarMeses(`${anoMes}-01`, 1).slice(0, 7);
}

/** Aniversário naquele ano (29/02 vira 28/02 em ano que não é bissexto). */
export function aniversarioNoAno(nascimento: DataISO, ano: number): DataISO {
  const md = nascimento.slice(5, 10);
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  return `${ano}-${md === "02-29" && !bissexto ? "02-28" : md}`;
}
