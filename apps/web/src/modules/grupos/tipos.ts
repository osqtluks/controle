/** Categorias (uma por produto) e Listas (um produto pode estar em várias) para organizar e filtrar. */

export interface Categoria {
  nome: string;
  ordem: number;
}

export interface Lista {
  id: string;
  nome: string;
  ordem: number;
  /** ids dos produtos, na ordem da lista */
  produtos: string[];
}

export interface Grupos {
  categorias: Categoria[];
  listas: Lista[];
}

/**
 * Filtro escolhido nas caixinhas: chaves "c:<nome da categoria>", "c:" (sem categoria),
 * "l:<id da lista>" e "l:" (sem lista). Vazio = mostra tudo.
 */
export type FiltroGrupos = string[];

export const SEM_CATEGORIA = "c:";
export const SEM_LISTA = "l:";

/** O produto entra se bater com QUALQUER caixinha marcada. */
export function passaNoFiltro(p: { id: string; categoria: string | null }, filtro: FiltroGrupos, grupos: Grupos): boolean {
  if (!filtro.length) return true;
  const cat = p.categoria?.trim() || "";
  for (const k of filtro) {
    if (k.startsWith("c:")) {
      if (k.slice(2) === cat) return true;
    } else if (k === SEM_LISTA) {
      if (!grupos.listas.some((l) => l.produtos.includes(p.id))) return true;
    } else if (k.startsWith("l:")) {
      if (grupos.listas.find((l) => l.id === k.slice(2))?.produtos.includes(p.id)) return true;
    }
  }
  return false;
}

/** Tira do filtro as chaves de categoria/lista que não existem mais. */
export function filtroValido(filtro: FiltroGrupos | undefined, grupos: Grupos): FiltroGrupos {
  return (filtro ?? []).filter(
    (k) =>
      k === SEM_CATEGORIA ||
      k === SEM_LISTA ||
      (k.startsWith("c:") && grupos.categorias.some((c) => c.nome === k.slice(2))) ||
      (k.startsWith("l:") && grupos.listas.some((l) => l.id === k.slice(2))),
  );
}
