export interface Tomada {
  id: string;
  nome: string;
  device_id: string;
  codigo: string;
  ambiente_id: string | null;
  ordem: number;
  ligada: boolean | null;
  potencia_w: number | null;
  lida_em: string | null;
}

export interface ConexaoTuya {
  regiao: string;
  access_id: string;
  /** Só os 4 últimos caracteres (a chave inteira nunca vai para a tela). */
  secret_final: string;
  testada_em: string | null;
}
