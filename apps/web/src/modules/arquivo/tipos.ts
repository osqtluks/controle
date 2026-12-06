/** Tudo que pode ir para o Arquivo (sai das listas e escolhas, mas não é excluído). */
export type TipoArquivado = "produto" | "cupom" | "conta" | "pessoa" | "carteira" | "categoria" | "planta" | "ambiente";

export interface ItemArquivado {
  tipo: TipoArquivado;
  id: string;
  nome: string;
  detalhe: string | null;
  /** Quando foi arquivado (quando o sistema sabe). */
  em: string | null;
  href: string | null;
}

export const ROTULO_ARQUIVADO: Record<TipoArquivado, string> = {
  produto: "Produto",
  cupom: "Cupom",
  conta: "Conta",
  pessoa: "Pessoa",
  carteira: "Carteira",
  categoria: "Categoria (finanças)",
  planta: "Planta",
  ambiente: "Ambiente (cultivo)",
};

/** Os que moram na tabela `arquivo` (os outros têm a marca "arquivada" no próprio registro). */
export const NA_TABELA = ["produto", "cupom", "conta"] as const;
export type EntidadeTabela = (typeof NA_TABELA)[number];
