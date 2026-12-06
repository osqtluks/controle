/** Sessão = uma conta à parte. A "Real" é a conta dona; as de teste começam vazias. */
export interface Sessao {
  id: string;
  nome: string;
  cor: string;
  real: boolean;
}

export interface SituacaoSessoes {
  /** A chave secreta está configurada no servidor? Sem ela não dá para criar/trocar. */
  configurado: boolean;
  /** A chave existe, mas o banco recusou (mensagem do erro). */
  falha?: string | null;
  atual: Sessao;
  lista: Sessao[];
}

export const CORES_SESSAO = ["#f59e0b", "#a78bfa", "#38bdf8", "#f472b6", "#fb7185", "#34d399"];
export const MAX_SESSOES = 10;
