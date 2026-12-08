export interface Avisos {
  resumo_ativo: boolean;
  resumo_hora: string; // "20:00"
  entregas_ativo: boolean;
  /** De quanto em quanto tempo repete o aviso de entrega/retirada pendente (5 a 120). */
  entregas_min: number;
  lembretes_ativo: boolean;
  /** Push quando as tomadas ligam/desligam (conferindo se obedeceram). */
  tomadas_ativo: boolean;
}

export const AVISOS_PADRAO: Avisos = {
  resumo_ativo: true,
  resumo_hora: "20:00",
  entregas_ativo: true,
  entregas_min: 10,
  lembretes_ativo: true,
  tomadas_ativo: true,
};

export const INTERVALOS_ENTREGA = [5, 10, 15, 30, 60];

export interface UsoArmazenamento {
  banco_bytes: number;
  arquivos: { bucket: string; bytes: number; qtd: number }[];
  linhas: Record<string, number>;
}

/** Limites do plano grátis do Supabase (conferir em supabase.com/pricing se mudar de plano). */
export const LIMITE_BANCO_BYTES = 500 * 1024 * 1024;
export const LIMITE_ARQUIVOS_BYTES = 1024 * 1024 * 1024;

export const NOME_BUCKET: Record<string, string> = { produtos: "Fotos dos produtos", cultivo: "Fotos do cultivo" };

export const NOME_TABELA: Record<string, string> = {
  vendas: "Vendas",
  venda_itens: "Itens de venda",
  produtos: "Produtos",
  lotes: "Entradas de estoque",
  movimentos_estoque: "Movimentos de estoque",
  consumos: "Consumo próprio",
  pessoas: "Pessoas",
  contas: "Contas",
  pagamentos: "Pagamentos",
  entregas: "Entregas",
  lembretes: "Lembretes",
  fin_lancamentos: "Lançamentos (Finanças)",
  cult_registros: "Registros do diário (Cultivo)",
  cult_plantas: "Plantas",
  historico: "Histórico de alterações",
  exclusoes: "Exclusões",
};

export function formatBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
  return `${(b / 1024 / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} GB`;
}
