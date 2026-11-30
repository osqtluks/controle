import type { Repeticao } from "@ct/core";

export interface Lembrete {
  id: string;
  titulo: string;
  detalhes: string | null;
  data_base: string;
  data: string;
  hora: string | null; // "18:30:00"
  repetir: Repeticao;
  avisar_antes_min: number;
  pessoa_id: string | null;
  concluido_em: string | null;
  pessoa: { nome: string } | null;
}

export const CAMPOS_LEMBRETE =
  "id, titulo, detalhes, data_base, data, hora, repetir, avisar_antes_min, pessoa_id, concluido_em, pessoa:pessoas(nome)";

export type Camada = "receber" | "pagar" | "entrega" | "lembrete" | "aniversario" | "previsao" | "vendas";

export const CAMADAS: { id: Camada; rotulo: string; cor: string; ponto: string }[] = [
  { id: "lembrete", rotulo: "Lembretes", cor: "bg-violet-500/20 text-violet-200", ponto: "bg-violet-400" },
  { id: "receber", rotulo: "A receber", cor: "bg-emerald-500/15 text-emerald-200", ponto: "bg-emerald-400" },
  { id: "pagar", rotulo: "A pagar", cor: "bg-sky-500/15 text-sky-200", ponto: "bg-sky-400" },
  { id: "entrega", rotulo: "Entregas", cor: "bg-amber-400/15 text-amber-200", ponto: "bg-amber-400" },
  { id: "aniversario", rotulo: "Aniversários", cor: "bg-pink-500/15 text-pink-200", ponto: "bg-pink-400" },
  { id: "previsao", rotulo: "Deve voltar", cor: "bg-teal-500/10 text-teal-200", ponto: "bg-teal-400" },
  { id: "vendas", rotulo: "Vendas", cor: "bg-white/5 text-muted", ponto: "bg-white/40" },
];

export interface EventoAgenda {
  id: string;
  data: string; // YYYY-MM-DD
  hora?: string | null; // "HH:MM"
  camada: Camada;
  titulo: string;
  detalhe?: string;
  link?: string;
  /** vermelho = atrasado; laranja = hoje */
  alerta?: "atrasado" | "hoje";
  feito?: boolean;
  lembrete?: Lembrete;
}

export const ANTECEDENCIAS: [number, string][] = [
  [0, "Na hora"],
  [15, "15 min antes"],
  [30, "30 min antes"],
  [60, "1 h antes"],
  [180, "3 h antes"],
  [1440, "1 dia antes"],
];
