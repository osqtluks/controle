import type { Lancamento, TipoLancamento } from "@ct/core";

export interface Carteira {
  id: string;
  nome: string;
  tipo: "banco" | "dinheiro" | "cartao" | "poupanca" | "outro";
  saldo_inicial_cents: number;
  arquivada: boolean;
  ordem: number;
}

export interface Categoria {
  id: string;
  nome: string;
  tipo: "entrada" | "saida";
  emoji: string | null;
  orcamento_cents: number | null;
  arquivada: boolean;
}

export interface LancamentoLinha {
  id: string;
  tipo: TipoLancamento;
  carteira_id: string;
  destino_id: string | null;
  categoria_id: string | null;
  valor_cents: number;
  data: string;
  descricao: string | null;
  estornado_em: string | null;
  created_at: string;
}

export const paraCore = (l: LancamentoLinha): Lancamento => ({
  id: l.id,
  tipo: l.tipo,
  carteiraId: l.carteira_id,
  destinoId: l.destino_id,
  categoriaId: l.categoria_id,
  valorCents: l.valor_cents,
  data: l.data,
  estornado: !!l.estornado_em,
});

export const TIPO_CARTEIRA: Record<Carteira["tipo"], { rotulo: string; emoji: string }> = {
  banco: { rotulo: "Banco", emoji: "🏦" },
  dinheiro: { rotulo: "Dinheiro", emoji: "💵" },
  cartao: { rotulo: "Cartão de crédito", emoji: "💳" },
  poupanca: { rotulo: "Poupança / reserva", emoji: "🐷" },
  outro: { rotulo: "Outro", emoji: "👛" },
};
