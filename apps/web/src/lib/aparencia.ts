/**
 * Aparência por APARELHO (localStorage): densidade, tema e modo discreto.
 * Fica no aparelho de propósito: no celular você pode querer "Amplo" e no PC "Denso".
 */

export type Densidade = "denso" | "padrao" | "amplo" | "grande";
export type Tema = "auto" | "escuro" | "claro";

export interface Aparencia {
  densidade: Densidade;
  tema: Tema;
  /** Borra valores e números na tela (tocar/passar o mouse mostra). */
  discreto: boolean;
  /** O que o modo discreto borra. */
  alvo: AlvoDiscreto;
  /** Leitura fácil: letras pequenas maiores (12→14 px, 14→16 px). Desligada por padrão (pedido do usuário, 08/12/2026). */
  leitura: boolean;
}

export type AlvoDiscreto = "numeros" | "textos" | "ambos" | "blocos";
const ALVOS: AlvoDiscreto[] = ["numeros", "textos", "ambos", "blocos"];

export const APARENCIA_PADRAO: Aparencia = { densidade: "denso", tema: "auto", discreto: false, alvo: "numeros", leitura: false };
// Padrão = a tela mais fina e menor (Denso, sem Leitura fácil); quem quiser maior escolhe em Ajustes › Aparência.
export const CHAVE_APARENCIA = "ct-aparencia";

/** Tamanho da fonte raiz: tudo no Tailwind é em rem, então a tela inteira escala junto. */
export const ESCALA: Record<Densidade, string> = { denso: "87.5%", padrao: "100%", amplo: "112.5%", grande: "125%" };

export function lerAparencia(): Aparencia {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_APARENCIA) ?? "{}") as Partial<Aparencia>;
    return {
      densidade: bruto.densidade && bruto.densidade in ESCALA ? bruto.densidade : "denso",
      tema: bruto.tema === "escuro" || bruto.tema === "claro" ? bruto.tema : "auto",
      discreto: bruto.discreto === true,
      alvo: bruto.alvo && ALVOS.includes(bruto.alvo) ? bruto.alvo : "numeros",
      leitura: bruto.leitura === true,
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
  html.dataset.discreto = a.alvo;
  html.classList.toggle("leitura", a.leitura);
}

export function salvarAparencia(a: Aparencia) {
  localStorage.setItem(CHAVE_APARENCIA, JSON.stringify(a));
  aplicarAparencia(a);
  window.dispatchEvent(new Event("ct-aparencia"));
}

/** Roda no <head> antes da pintura (sem "piscar" no tamanho/tema errado). Mesma lógica de aplicarAparencia. */
export const SCRIPT_APARENCIA = `(function(){try{var a=JSON.parse(localStorage.getItem(${JSON.stringify(CHAVE_APARENCIA)})||"{}");var e=${JSON.stringify(ESCALA)};var h=document.documentElement;h.style.fontSize=e[a.densidade]||e.denso;if(a.tema==="escuro"||a.tema==="claro")h.dataset.tema=a.tema;if(a.discreto===true)h.classList.add("discreto");if(a.alvo)h.dataset.discreto=a.alvo;if(a.leitura===true)h.classList.add("leitura");}catch(_){}})();`;
