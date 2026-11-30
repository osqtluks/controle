import { diasEntre, type DataISO } from "./contas";

// ───────────── fases ─────────────
export type FaseCultivo = "germinacao" | "muda" | "vegetativo" | "floracao" | "secagem" | "cura" | "finalizada";

export const FASES: { id: FaseCultivo; rotulo: string; emoji: string }[] = [
  { id: "germinacao", rotulo: "Germinação", emoji: "🌰" },
  { id: "muda", rotulo: "Muda", emoji: "🌱" },
  { id: "vegetativo", rotulo: "Vegetativo", emoji: "🌿" },
  { id: "floracao", rotulo: "Floração", emoji: "🌸" },
  { id: "secagem", rotulo: "Secagem", emoji: "🍂" },
  { id: "cura", rotulo: "Cura", emoji: "🫙" },
  { id: "finalizada", rotulo: "Finalizada", emoji: "✅" },
];

/** "Dia 23 · semana 4" contando a partir de `desde` (dia 1 = o próprio dia). */
export function semanaDe(desde: DataISO, hoje: DataISO): { dias: number; semana: number } {
  const dias = Math.max(0, diasEntre(desde, hoje)) + 1;
  return { dias, semana: Math.ceil(dias / 7) };
}

// ───────────── clima ─────────────
/** Pressão de vapor de saturação (kPa) — fórmula de Tetens. */
export function pressaoSaturacao(tempC: number): number {
  return 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3));
}

/** VPD da folha (kPa). A folha costuma estar ~2 °C abaixo do ar. */
export function vpd(tempArC: number, umidadePct: number, offsetFolhaC = 2): number {
  const folha = pressaoSaturacao(tempArC - offsetFolhaC);
  const ar = pressaoSaturacao(tempArC) * (umidadePct / 100);
  return Math.round((folha - ar) * 100) / 100;
}

/** Faixa de VPD recomendada por fase (kPa). */
export const VPD_IDEAL: Record<"muda" | "vegetativo" | "floracao", [number, number]> = {
  muda: [0.4, 0.8],
  vegetativo: [0.8, 1.2],
  floracao: [1.2, 1.6],
};

export function avaliarVpd(valor: number, fase: FaseCultivo): "baixo" | "ideal" | "alto" {
  const f = fase === "germinacao" || fase === "muda" ? "muda" : fase === "vegetativo" ? "vegetativo" : "floracao";
  const [min, max] = VPD_IDEAL[f];
  return valor < min ? "baixo" : valor > max ? "alto" : "ideal";
}

/** Luz acumulada no dia (mol/m²/dia) = PPFD × horas × 0,0036. */
export function dli(ppfd: number, horas: number): number {
  return Math.round(ppfd * horas * 0.0036 * 10) / 10;
}

/** EC (mS/cm) ↔ PPM, escala 500 (Hanna/EUA) ou 700 (Eutech/Europa). */
export function ecParaPpm(ec: number, escala: 500 | 700 = 500): number {
  return Math.round(ec * escala);
}
export function ppmParaEc(ppm: number, escala: 500 | 700 = 500): number {
  return Math.round((ppm / escala) * 100) / 100;
}

/** Quanto de cada nutriente (ml) para `litros` de água na dose `mlPorLitro`. */
export function diluicao(mlPorLitro: number, litros: number): number {
  return Math.round(mlPorLitro * litros * 10) / 10;
}

// ───────────── espaço (retângulos em cm) ─────────────
export interface Retangulo {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Retângulos com o mesmo grupo foram mesclados numa área só. */
  grupo: string;
}

interface Grade {
  xs: number[];
  ys: number[];
  cheio: boolean[][]; // [i][j] = célula entre xs[i]..xs[i+1] e ys[j]..ys[j+1]
}

/** Compressão de coordenadas: divide o plano nas bordas dos retângulos e marca as células cobertas. */
function grade(rs: readonly Retangulo[]): Grade {
  const xs = [...new Set(rs.flatMap((r) => [r.x, r.x + r.w]))].sort((a, b) => a - b);
  const ys = [...new Set(rs.flatMap((r) => [r.y, r.y + r.h]))].sort((a, b) => a - b);
  const cheio = xs.slice(0, -1).map((x0, i) =>
    ys.slice(0, -1).map((y0, j) => {
      const cx = (x0 + xs[i + 1]!) / 2;
      const cy = (y0 + ys[j + 1]!) / 2;
      return rs.some((r) => cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.h);
    }),
  );
  return { xs, ys, cheio };
}

/** Área real (cm²) da união — partes sobrepostas contam uma vez só. */
export function areaUniao(rs: readonly Retangulo[]): number {
  if (!rs.length) return 0;
  const g = grade(rs);
  let a = 0;
  g.cheio.forEach((col, i) =>
    col.forEach((c, j) => {
      if (c) a += (g.xs[i + 1]! - g.xs[i]!) * (g.ys[j + 1]! - g.ys[j]!);
    }),
  );
  return a;
}

/** Células preenchidas da união (para desenhar a área sem "costuras" e sem sobreposição escura). */
export function celulasUniao(rs: readonly Retangulo[]): { x: number; y: number; w: number; h: number }[] {
  if (!rs.length) return [];
  const g = grade(rs);
  const out: { x: number; y: number; w: number; h: number }[] = [];
  g.cheio.forEach((col, i) =>
    col.forEach((c, j) => {
      if (c) out.push({ x: g.xs[i]!, y: g.ys[j]!, w: g.xs[i + 1]! - g.xs[i]!, h: g.ys[j + 1]! - g.ys[j]! });
    }),
  );
  return out;
}

/** Contorno externo da união como segmentos [x1,y1,x2,y2] (bordas internas somem ao mesclar). */
export function contornoUniao(rs: readonly Retangulo[]): [number, number, number, number][] {
  if (!rs.length) return [];
  const g = grade(rs);
  const cheio = (i: number, j: number) => i >= 0 && j >= 0 && i < g.cheio.length && j < (g.cheio[0]?.length ?? 0) && g.cheio[i]![j]!;
  const segs: [number, number, number, number][] = [];
  for (let i = 0; i < g.cheio.length; i++)
    for (let j = 0; j < g.cheio[i]!.length; j++) {
      if (!cheio(i, j)) continue;
      const [x0, x1, y0, y1] = [g.xs[i]!, g.xs[i + 1]!, g.ys[j]!, g.ys[j + 1]!];
      if (!cheio(i, j - 1)) segs.push([x0, y0, x1, y0]);
      if (!cheio(i, j + 1)) segs.push([x0, y1, x1, y1]);
      if (!cheio(i - 1, j)) segs.push([x0, y0, x0, y1]);
      if (!cheio(i + 1, j)) segs.push([x1, y0, x1, y1]);
    }
  return segs;
}

/** Áreas por grupo (cada grupo = uma área mesclada). */
export function areasPorGrupo(rs: readonly Retangulo[]): { grupo: string; cm2: number; rets: Retangulo[] }[] {
  const m = new Map<string, Retangulo[]>();
  for (const r of rs) m.set(r.grupo, [...(m.get(r.grupo) ?? []), r]);
  return [...m.entries()].map(([grupo, rets]) => ({ grupo, rets, cm2: areaUniao(rets) }));
}

/** "1,44 m²" */
export function formatArea(cm2: number): string {
  return `${(cm2 / 10000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} m²`;
}
