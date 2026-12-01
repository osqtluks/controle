import { REGRAS_PADRAO, type Flag, type RegrasVenda, type StatusCliente } from "@ct/core";

export interface HorarioEntrega {
  /** 0 = domingo … 6 = sábado */
  dias: number[];
  de: string; // "18:00"
  ate: string; // "22:00"
}

export interface Pessoa {
  id: string;
  nome: string;
  apelido: string | null;
  tipo: "cliente" | "fornecedor" | "ambos";
  telefone: string | null;
  observacoes: string | null;
  endereco: string | null;
  referencia: string | null;
  horarios_entrega: HorarioEntrega[];
  aniversario: string | null;
  indicado_por: string | null;
  indicado_em: string | null;
  flags: Flag[];
  margem_colaborador_bps: number | null;
  margem_entregador_bps: number | null;
  created_at: string;
  /** "Gelo": some das listas, mas continua acessível pela lista de arquivadas. */
  arquivada: boolean;
  /** Excluída: some de tudo; volta pelo Histórico de exclusões. */
  excluida_em: string | null;
}

export const FLAGS: { id: Flag; rotulo: string; dica: string; cor: string }[] = [
  { id: "colaborador", rotulo: "Colaborador", dica: "Compra pelo custo + margem pequena", cor: "bg-teal-500/15 text-teal-300" },
  { id: "entregador", rotulo: "Entregador", dica: "Faz entregas; pode receber em produto", cor: "bg-fuchsia-500/15 text-fuchsia-300" },
];

/** Margem que vale para a pessoa (a dela ou a padrão das Regras de venda). */
export function margemDe(p: Pick<Pessoa, "margem_colaborador_bps" | "margem_entregador_bps">, f: Flag, r: RegrasVenda = REGRAS_PADRAO): number {
  return f === "colaborador" ? (p.margem_colaborador_bps ?? r.margemColaboradorBps) : (p.margem_entregador_bps ?? r.margemEntregadorBps);
}

export const CAMPOS_PESSOA =
  "id, nome, apelido, tipo, telefone, observacoes, endereco, referencia, horarios_entrega, aniversario, indicado_por, indicado_em, flags, margem_colaborador_bps, margem_entregador_bps, created_at, arquivada, excluida_em";

export const TIPO_PESSOA: Record<Pessoa["tipo"], string> = {
  cliente: "Cliente",
  fornecedor: "Fornecedor",
  ambos: "Cliente e fornecedor",
};

export const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** "Seg–Sex 18:00–22:00" / "Sáb, Dom 10:00–14:00" */
export function descreverHorario(h: HorarioEntrega): string {
  const d = [...h.dias].sort((a, b) => a - b);
  const seguidos = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1]! + 1);
  const dias =
    d.length === 7 ? "Todo dia" : seguidos ? `${DIAS_CURTOS[d[0]!]}–${DIAS_CURTOS[d.at(-1)!]}` : d.map((x) => DIAS_CURTOS[x]).join(", ");
  return `${dias} ${h.de}–${h.ate}`;
}

/** Ex.: "Sex" é dia de entrega? (para avisos na venda) */
export function entregaHoje(hs: HorarioEntrega[], diaSemana: number): HorarioEntrega[] {
  return hs.filter((h) => h.dias.includes(diaSemana));
}

export const COR_STATUS: Record<StatusCliente, string> = {
  sem_compras: "bg-white/5 text-muted",
  novo: "bg-sky-500/15 text-sky-300",
  ativo: "bg-emerald-500/15 text-emerald-300",
  esfriando: "bg-orange-500/15 text-orange-300",
  parado: "bg-red-500/15 text-red-300",
};
