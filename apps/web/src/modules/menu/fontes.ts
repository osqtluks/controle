import { Archivo, Caveat_Brush, Mr_Dafoe, Permanent_Marker, Syne, Unbounded } from "next/font/google";
import type { CSSProperties } from "react";
import type { FonteTitulo, LetraAssinatura } from "./tipos";

// Fontes do cabeçalho do Menu (Google Fonts, licença OFL; o Next guarda uma cópia no próprio site).
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], display: "swap" });
const unbounded = Unbounded({ subsets: ["latin"], display: "swap", preload: false });
const syne = Syne({ subsets: ["latin"], display: "swap", preload: false });
const dafoe = Mr_Dafoe({ subsets: ["latin"], weight: "400", display: "swap" });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const caveat = Caveat_Brush({ subsets: ["latin"], weight: "400", display: "swap", preload: false });

/** Estilo de cada fonte de título (família + peso + largura). */
export const ESTILO_TITULO: Record<FonteTitulo, CSSProperties> = {
  cartaz: { fontFamily: archivo.style.fontFamily, fontWeight: 900, fontStretch: "125%", letterSpacing: "-0.01em" },
  redonda: { fontFamily: unbounded.style.fontFamily, fontWeight: 800, letterSpacing: "-0.02em" },
  descolada: { fontFamily: syne.style.fontFamily, fontWeight: 800, letterSpacing: "-0.03em" },
  classica: { fontWeight: 900, letterSpacing: "-0.03em" },
};

/** Texto pequeno (chamada e bloco ao lado) acompanha a fonte do título, mais leve. */
export const ESTILO_APOIO: Record<FonteTitulo, CSSProperties> = {
  cartaz: { fontFamily: archivo.style.fontFamily, fontWeight: 800, fontStretch: "112%" },
  redonda: { fontFamily: unbounded.style.fontFamily, fontWeight: 600 },
  descolada: { fontFamily: syne.style.fontFamily, fontWeight: 700 },
  classica: { fontWeight: 800 },
};

export const ESTILO_ASSINATURA: Record<LetraAssinatura, CSSProperties> = {
  caneta: { fontFamily: dafoe.style.fontFamily, fontWeight: 400 },
  marcador: { fontFamily: marker.style.fontFamily, fontWeight: 400 },
  pincel: { fontFamily: caveat.style.fontFamily, fontWeight: 400 },
};

/** Tamanho relativo de cada letra à mão (umas são bem maiores que outras no mesmo corpo). */
export const ESCALA_ASSINATURA: Record<LetraAssinatura, number> = { caneta: 1.35, marcador: 0.8, pincel: 1 };
