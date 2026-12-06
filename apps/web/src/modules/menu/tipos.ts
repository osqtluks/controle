export type FonteTitulo = "cartaz" | "redonda" | "descolada" | "classica";
export type LetraAssinatura = "marcador" | "pincel" | "caneta";

export const FONTES_TITULO: { id: FonteTitulo; nome: string }[] = [
  { id: "cartaz", nome: "Cartaz" },
  { id: "redonda", nome: "Redonda" },
  { id: "descolada", nome: "Descolada" },
  { id: "classica", nome: "Clássica" },
];
export const LETRAS_ASSINATURA: { id: LetraAssinatura; nome: string }[] = [
  { id: "caneta", nome: "Caneta" },
  { id: "marcador", nome: "Marcador" },
  { id: "pincel", nome: "Pincel" },
];

/** Cabeçalho do Menu no estilo cartaz: chamada pequena, título grande, assinatura à mão e texto ao lado. */
export interface CabecalhoMenu {
  estilo: "cartaz" | "simples";
  chamada: string;
  assinatura: string;
  fonte: FonteTitulo;
  letra: LetraAssinatura;
  /** Mesmo formato da cor dos cards ("#rrggbb" ou degradê "#a,#b[,#c]"); null = verde/dourado do tema. */
  cor: string | null;
  /** Cor da assinatura; null = igual ao título. */
  corAssinatura: string | null;
  inclinado: boolean;
}

export interface PrefsMenu {
  titulo: string;
  /** No estilo cartaz vira o bloco de texto ao lado da assinatura (aceita quebra de linha). */
  subtitulo: string;
  mostrar_estoque: boolean;
  cabecalho: CabecalhoMenu;
  /** Ordem escolhida à mão (arrastando): ids dos produtos. Os que não estão aqui vão no fim. */
  ordem?: string[];
  /** Categorias/listas que entram no Menu ("c:nome", "l:id", "c:" sem categoria, "l:" sem lista). Vazio = todas. */
  filtro?: string[];
}

/** Degradê do tema (o mesmo do título antigo): esmeralda → lima → âmbar. */
export const COR_TEMA = "#6ee7b7,#d9f99d,#fcd34d";

export const CABECALHO_PADRAO: CabecalhoMenu = {
  estilo: "cartaz",
  chamada: "Escolha o seu",
  assinatura: "da casa",
  fonte: "cartaz",
  letra: "caneta",
  cor: null,
  corAssinatura: null,
  inclinado: true,
};

export const PREFS_MENU_PADRAO: PrefsMenu = {
  titulo: "Cardápio",
  subtitulo: "Preço por grama\nquanto mais leva\nmenos paga",
  mostrar_estoque: false,
  cabecalho: CABECALHO_PADRAO,
};

/** Descrição alternativa de um produto, só para o Menu (a padrão continua no produto). */
export interface DescricaoVitrine {
  id: string;
  produto_id: string;
  texto: string;
}
