/**
 * Pedaço do app carregado só na hora (gerar imagem/PDF, recortar foto).
 * Depois de uma atualização do site, a tela aberta antes ainda procura os pedaços da versão velha, que não
 * existem mais ("Failed to load chunk"). Aí recarrega a página uma vez para pegar a versão nova.
 */
const CHAVE = "ct-recarregou-versao";

export function ehErroDeVersao(e: unknown): boolean {
  const msg = `${(e as Error)?.name ?? ""} ${(e as Error)?.message ?? e}`;
  return /chunk|dynamically imported module|Importing a module script failed|error loading dynamically/i.test(msg);
}

/** Recarrega para a versão nova (no máximo uma vez a cada 30 s, para nunca ficar em loop). */
export function recarregarVersaoNova(): boolean {
  try {
    const antes = Number(sessionStorage.getItem(CHAVE) ?? 0);
    if (Date.now() - antes < 30_000) return false;
    sessionStorage.setItem(CHAVE, String(Date.now()));
  } catch {
    /* sem sessionStorage: recarrega mesmo assim */
  }
  window.location.reload();
  return true;
}

export async function carregar<T>(f: () => Promise<T>): Promise<T> {
  try {
    return await f();
  } catch (e) {
    if (ehErroDeVersao(e) && recarregarVersaoNova()) throw new Error("O app foi atualizado. Recarregando… depois é só tentar de novo.");
    throw e;
  }
}
