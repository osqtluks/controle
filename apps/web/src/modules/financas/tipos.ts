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
  corrige_id?: string | null;
  /** De onde veio (montado no servidor). */
  origem?: OrigemLancamento;
}

/** De onde veio um lançamento: digitado, corrigindo outro, ou importado do extrato (e se abateu alguma conta). */
export type OrigemLancamento =
  | { tipo: "manual" }
  | { tipo: "correcao"; corrigeId: string }
  | {
      tipo: "extrato";
      data: string;
      descricao: string | null;
      /** Conta abatida na importação (vazio se não abateu nenhuma ou se for do negócio no modo pânico). */
      conta: { id: string; numero: number; tipo: "receber" | "pagar"; pessoa: string | null; vendaId: string | null } | null;
    };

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
