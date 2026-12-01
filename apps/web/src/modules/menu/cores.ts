import type { CSSProperties } from "react";

/** Cor do card: "#rrggbb" (sólida) ou degradê de 2 ou 3 cores "#rrggbb,#rrggbb[,#rrggbb]". */
export type CorCard = string;

export const COR_VALIDA = /^#[0-9a-f]{6}(,#[0-9a-f]{6}){0,2}$/;

export interface Predefinicao {
  nome: string;
  cor: CorCard;
}

/** Pedras preciosas (sólidas, ficam com brilho de joia no fundo escuro). */
export const GEMAS: Predefinicao[] = [
  { nome: "Ouro", cor: "#f5b921" },
  { nome: "Rubi", cor: "#e0115f" },
  { nome: "Esmeralda", cor: "#2ecc71" },
  { nome: "Safira", cor: "#3b6ef6" },
  { nome: "Ametista", cor: "#a463f2" },
  { nome: "Água-marinha", cor: "#5ee6d3" },
  { nome: "Topázio azul", cor: "#38bdf8" },
  { nome: "Turmalina", cor: "#f472b6" },
  { nome: "Granada", cor: "#c0392b" },
  { nome: "Citrino", cor: "#facc15" },
  { nome: "Diamante", cor: "#d6f3ff" },
  { nome: "Platina", cor: "#c9ced6" },
];

/** Degradês pastel ("fofinhos") para a borda, o botão em destaque e o selo. */
export const PASTEIS: Predefinicao[] = [
  { nome: "Algodão-doce", cor: "#fbc2eb,#a6c1ee" },
  { nome: "Pêssego", cor: "#ffd1a9,#ff9a9e" },
  { nome: "Menta", cor: "#b8f5d0,#8fd3f4" },
  { nome: "Lavanda", cor: "#e0c3fc,#8ec5fc" },
  { nome: "Pôr do sol", cor: "#fddb92,#f6a6c1" },
  { nome: "Sereia", cor: "#a1ffce,#c9b6ff" },
  { nome: "Limonada", cor: "#fdfcb8,#a8edea" },
  { nome: "Aurora", cor: "#ffc3a0,#d4a5ff" },
];

/**
 * Degradês vibrantes de 3 cores, inspirados em relógios coloridos de praia/surf (cores das pulseiras,
 * caixas e telas). Nomes próprios. Ficam "glowy" no fundo escuro do card.
 */
export const VIBES: Predefinicao[] = [
  { nome: "Ponche de frutas", cor: "#2ee6c5,#ff5c8a,#b6f23a" },
  { nome: "Maçã azeda", cor: "#c13bd9,#ff7a59,#c8ff3d" },
  { nome: "Picolé", cor: "#ff2fa0,#f6f04a,#46d8f0" },
  { nome: "Brilho de neon", cor: "#14b8c4,#f7e463,#ff2f6d" },
  { nome: "Onda de calor", cor: "#2a3bd6,#47b4ff,#ff3348" },
  { nome: "Costa neon", cor: "#2fd04a,#f2e81f,#3b4fd8" },
  { nome: "Pulsar", cor: "#18c6a6,#ffb238,#ff6b3d" },
  { nome: "Tubarão-lanterna", cor: "#22d3ee,#fde047,#ff2d95" },
  { nome: "Flash", cor: "#ffe600,#29d3ff,#ff2e88" },
  { nome: "Pôr do sol tropical", cor: "#ff6a1a,#ffb347,#ffd84d" },
  { nome: "Cidade do surfe", cor: "#ff7a1a,#f5b041,#1f2a6b" },
  { nome: "Flor power", cor: "#5ad8f0,#ffb3c7,#9be86b" },
  { nome: "Chá de lavanda", cor: "#2cc7d9,#f7a8d0,#c9a7ff" },
  { nome: "Lagoa", cor: "#8fd3ff,#ff3fa4,#b9e9ff" },
  { nome: "Brisa de frutas vermelhas", cor: "#ff6fa8,#c9b6ff,#7ff0a0" },
  { nome: "Pink horizonte", cor: "#1fb5c9,#ff6fb5,#c06bff" },
  { nome: "Mix de melão", cor: "#8be3b3,#f8a5c2,#ffbe8a" },
  { nome: "Açaí", cor: "#7aa6d9,#cdd98a,#4a2f7a" },
  { nome: "Pitaya", cor: "#ff3b5c,#ff8fb1,#2a1a2e" },
  { nome: "Fizz", cor: "#38c9c9,#ffe08a,#ff7ac0" },
  { nome: "Mel", cor: "#b98ae6,#a6c86b,#e0a85c" },
  { nome: "Baía de coral", cor: "#ff6f61,#8fd694,#6a5acd" },
  { nome: "Cítrico", cor: "#ff8fc8,#c9a7ff,#9be08a" },
  { nome: "Tangerina", cor: "#ffb347,#ff8a1f,#ffd27a" },
  { nome: "Quivi", cor: "#3ee0b5,#7ef0d0,#1fae8c" },
  { nome: "Tartaruga lisérgica", cor: "#7fe7e0,#a9d6ff,#f3c6ff" },
  { nome: "Céu", cor: "#b7c8ff,#8fa8e8,#dfe7ff" },
  { nome: "Menta pra você", cor: "#9ff0d8,#d98aff,#f2d6ff" },
  { nome: "Rosa sálvia", cor: "#9fd8c8,#ffc2d6,#3fa0c8" },
  { nome: "Pôr do sol de verão", cor: "#ff5f6d,#ffc371,#ff9a8b" },
  { nome: "Recife", cor: "#ff9ec7,#6fe3ff,#c2f970" },
  { nome: "Verde-chá", cor: "#c8e08a,#f2d6a0,#57c9b4" },
  { nome: "Sempre-verde", cor: "#1f8a4c,#3ccf6e,#0f3d24" },
  { nome: "Índigo e areia", cor: "#3a2f6b,#d9a88a,#ff8a6b" },
  { nome: "Mar e areia", cor: "#2f5f8a,#d9a07a,#1c2f4a" },
  { nome: "Costa fria", cor: "#bfae94,#7a8fa6,#e6dccb" },
  { nome: "Cimento", cor: "#c7c9cc,#8a8f96,#f2f2f2" },
  { nome: "Primário de 81", cor: "#f5e000,#1e90ff,#ff3030" },
  { nome: "Preto e neon", cor: "#39ff14,#ff2d55,#1fb6ff" },
  { nome: "Tie-dye nuvem", cor: "#5fe0d3,#ffb0d0,#c9c9ff" },
];

function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgbHex = (c: number[]) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
const misturar = (a: string, b: string, t: number) => {
  const x = hexRgb(a);
  const y = hexRgb(b);
  return rgbHex(x.map((v, i) => v + (y[i]! - v) * t));
};
const rgba = (h: string, a: number) => `rgba(${hexRgb(h).join(",")},${a})`;
/** Luminância relativa (0 = preto, 1 = branco), para escolher texto preto ou branco no botão. */
function luminancia(h: string) {
  const [r, g, b] = hexRgb(h).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Cor principal (a do brilho e das partículas). */
export function corPrincipal(cor: CorCard): string {
  return cor.split(",")[0]!;
}

/**
 * Variáveis CSS do card a partir da cor: claro → meio → escuro para os degradês,
 * brilho para a sombra, e texto preto ou branco conforme o contraste.
 */
export function varsDaCor(cor: CorCard): CSSProperties {
  const [a, b, c] = cor.split(",") as [string, string | undefined, string | undefined];
  const c1 = b ? a : misturar(a, "#ffffff", 0.45);
  const c2 = c ? b! : b ? misturar(a, b, 0.5) : a;
  const c3 = c ? c : b ? b : misturar(a, "#000000", 0.35);
  const textoDest = luminancia(c2) > 0.35 ? "#000000" : "#ffffff";
  return {
    "--c1": c1,
    "--c2": c2,
    "--c3": c3,
    "--brilho": rgba(c2, 0.55),
    "--suave": rgba(c1, 0.7),
    "--anel": rgba(c2, 0.18),
    "--fundo-desc": rgba(c2, 0.16),
    "--texto-dest": textoDest,
  } as CSSProperties;
}

/** Cor do brilho/partículas para cada estilo quando não há cor escolhida. */
export const COR_PADRAO = { simples: "#34d399", top: "#34d399", premium: "#f5b921" } as const;
