/** "Usei X g do meu estoque" — sai dos lotes mais antigos, com custo real, mas não é venda. */
export interface Consumo {
  id: string;
  produto_id: string;
  produto_nome: string;
  data: string;
  quantidade_dg: number;
  custo_cents: number;
  observacoes: string | null;
  desfeito_em: string | null;
  created_at: string;
}

export interface OpcaoProdutoConsumo {
  id: string;
  nome: string;
  estoque_dg: number;
}
