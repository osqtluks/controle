/** Campos de uma tela guardados enquanto digita: assinatura de cada campo (tag:tipo:nome) e o valor. */
export interface DadosFormulario {
  a: string[];
  v: (string | boolean)[];
}

/** Resumo de uma Nova venda pela metade (para listar sem abrir). */
export interface ResumoVenda {
  cliente?: string | null;
  itens?: number;
  total_cents?: number;
  produtos?: string[];
}

export interface RascunhoVenda {
  id: string;
  chave: string;
  titulo: string | null;
  resumo: ResumoVenda;
  arquivado_em: string | null;
  created_at: string;
  updated_at: string;
}

export const CHAVE_VENDA = (id: string) => `v:${id}`;
