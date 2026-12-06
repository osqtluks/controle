export interface ResultadoBusca {
  grupo: "Telas" | "Pessoas" | "Produtos" | "Vendas" | "Contas" | "Lembretes";
  titulo: string;
  sub: string;
  href: string;
}

/** Evento global que abre a busca (botão do menu, barra do celular, Ctrl+K). */
export const ABRIR_BUSCA = "ct-busca-abrir";
