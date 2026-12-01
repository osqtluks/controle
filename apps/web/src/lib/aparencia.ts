/**
 * Aparência por APARELHO (localStorage): densidade, tema e modo discreto.
 * Fica no aparelho de propósito: no celular você pode querer "Amplo" e no PC "Denso".
 */

export type Densidade = "denso" | "padrao" | "amplo";
export type Tema = "auto" | "escuro" | "claro";

export interface Aparencia {
  densidade: Densidade;
  tema: Tema;
  /** Borra valores e números na tela (tocar/passar o mouse mostra). */
  discreto: boolean;
}

export const APARENCIA_PADRAO: Aparencia = { densidade: "padrao", tema: "auto", discreto: false };
export const CHAVE_APARENCIA = "ct-aparencia";

/** Tamanho da fonte raiz: tudo no Tailwind é em rem, então a tela inteira escala junto. */
export const ESCALA: Record<Densidade, string> = { denso: "87.5%", padrao: "100%", amplo: "112.5%" };

export function lerAparencia(): Aparencia {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_APARENCIA) ?? "{}") as Partial<Aparencia>;
    return {
      densidade: bruto.densidade && bruto.densidade in ESCALA ? bruto.densidade : "padrao",
      tema: bruto.tema === "escuro" || bruto.tema === "claro" ? bruto.tema : "auto",
      discreto: bruto.discreto === true,
    };
  } catch {
    return APARENCIA_PADRAO;
  }
}

export function aplicarAparencia(a: Aparencia) {
  const html = document.documentElement;
  html.style.fontSize = ESCALA[a.densidade];
  if (a.tema === "auto") delete html.dataset.tema;
  else html.dataset.tema = a.tema;
  html.classList.toggle("discreto", a.discreto);
}

export function salvarAparencia(a: Aparencia) {
  localStorage.setItem(CHAVE_APARENCIA, JSON.stringify(a));
  aplicarAparencia(a);
  window.dispatchEvent(new Event("ct-aparencia"));
}

/** Roda no <head> antes da pintura (sem "piscar" no tamanho/tema errado). Mesma lógica de aplicarAparencia. */
export const SCRIPT_APARENCIA = `(function(){try{var a=JSON.parse(localStorage.getItem(${JSON.stringify(CHAVE_APARENCIA)})||"{}");var e=${JSON.stringify(ESCALA)};var h=document.documentElement;if(e[a.densidade])h.style.fontSize=e[a.densidade];if(a.tema==="escuro"||a.tema==="claro")h.dataset.tema=a.tema;if(a.discreto===true)h.classList.add("discreto");}catch(_){}})();`;
