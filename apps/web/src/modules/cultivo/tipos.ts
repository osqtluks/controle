import type { FaseCultivo, Retangulo } from "@ct/core";

export interface Ambiente {
  id: string;
  nome: string;
  tipo: "indoor" | "outdoor" | "estufa";
  formas: Retangulo[];
  altura_cm: number | null;
  luz: string | null;
  luz_watts: number | null;
  notas: string | null;
  arquivado: boolean;
}

export interface Planta {
  id: string;
  nome: string;
  genetica: string | null;
  banco: string | null;
  tipo: "foto" | "auto";
  origem: "semente" | "clone";
  ambiente_id: string | null;
  pos_x: number | null;
  pos_y: number | null;
  vaso_litros: number | null;
  substrato: string | null;
  fase: FaseCultivo;
  inicio: string;
  fase_desde: string;
  foto_path: string | null;
  notas: string | null;
  arquivada: boolean;
  foto_url?: string | null;
}

export type TipoRegistro =
  | "rega"
  | "nutrientes"
  | "medicao"
  | "poda"
  | "treino"
  | "transplante"
  | "fase"
  | "observacao"
  | "problema"
  | "colheita"
  | "foto";

export interface DadosRegistro {
  agua_l?: number;
  ph?: number;
  ec?: number;
  ppm?: number;
  runoff_ph?: number;
  runoff_ec?: number;
  itens?: { nome: string; ml_l: number }[];
  temp_c?: number;
  umidade?: number;
  vpd?: number;
  altura_cm?: number;
  ppfd?: number;
  horas_luz?: number;
  de?: FaseCultivo;
  para?: FaseCultivo;
  umido_g?: number;
  seco_g?: number;
}

export interface Registro {
  id: string;
  planta_id: string | null;
  ambiente_id: string | null;
  em: string;
  tipo: TipoRegistro;
  dados: DadosRegistro;
  nota: string | null;
  foto_path: string | null;
  foto_url?: string | null;
}

export const TIPOS_REGISTRO: { id: TipoRegistro; rotulo: string; emoji: string; manual: boolean }[] = [
  { id: "rega", rotulo: "Rega", emoji: "💧", manual: true },
  { id: "nutrientes", rotulo: "Nutrientes", emoji: "🧪", manual: true },
  { id: "medicao", rotulo: "Medição", emoji: "🌡️", manual: true },
  { id: "poda", rotulo: "Poda", emoji: "✂️", manual: true },
  { id: "treino", rotulo: "Treino (LST/HST)", emoji: "🪢", manual: true },
  { id: "transplante", rotulo: "Transplante", emoji: "🪴", manual: true },
  { id: "observacao", rotulo: "Observação", emoji: "📝", manual: true },
  { id: "problema", rotulo: "Problema / praga", emoji: "⚠️", manual: true },
  { id: "foto", rotulo: "Foto", emoji: "📷", manual: true },
  { id: "colheita", rotulo: "Colheita", emoji: "🧺", manual: true },
  { id: "fase", rotulo: "Mudou de fase", emoji: "➡️", manual: false },
];

export const TIPO_AMBIENTE: Record<Ambiente["tipo"], string> = { indoor: "Indoor (tenda/quarto)", outdoor: "Outdoor", estufa: "Estufa" };
