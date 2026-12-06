import type { KeyboardEvent as TeclaReact } from "react";

/**
 * Modo pânico (por APARELHO, em localStorage): some na hora com os menus escolhidos.
 * Liga/desliga pelo atalho do teclado (PC), pelo pontinho do nome (PC) ou pelo botão escondido (celular).
 * É só CSS + redirecionar: os dados continuam protegidos pela senha rápida/RLS como sempre.
 */

export type CantoOculto = "sup-esq" | "sup-dir" | "inf-esq" | "inf-dir";

export interface ConfigPanico {
  /** Slugs dos módulos que SOMEM ("" = Painel). Os outros ficam. */
  somem: string[];
  /** Atalho do teclado, ex.: "Ctrl+Shift+X" (vazio = sem atalho). */
  atalho: string;
  /** Também liga o modo discreto ao entrar no pânico. */
  discreto: boolean;
  /** Pede a senha rápida para SAIR do pânico. */
  senhaParaSair: boolean;
  /** Celular: canto do botão escondido (toque duas vezes). */
  canto: CantoOculto;
  /** Para onde vai quando a tela atual some ("" = Painel). */
  destino: string;
}

export const PANICO_PADRAO: ConfigPanico = {
  somem: [],
  atalho: "Ctrl+Shift+X",
  discreto: true,
  senhaParaSair: false,
  canto: "sup-dir",
  destino: "",
};

export const CHAVE_PANICO = "ct-panico";
export const CHAVE_PANICO_ATIVO = "ct-panico-ativo";
export const EVENTO_PANICO = "ct-panico";
const ID_ESTILO = "ct-panico-css";

export function lerPanico(): ConfigPanico {
  try {
    const b = JSON.parse(localStorage.getItem(CHAVE_PANICO) ?? "{}") as Partial<ConfigPanico>;
    return {
      somem: Array.isArray(b.somem) ? b.somem.filter((x) => typeof x === "string") : [],
      atalho: typeof b.atalho === "string" ? b.atalho : PANICO_PADRAO.atalho,
      discreto: b.discreto !== false,
      senhaParaSair: b.senhaParaSair === true,
      canto: b.canto && ["sup-esq", "sup-dir", "inf-esq", "inf-dir"].includes(b.canto) ? b.canto : "sup-dir",
      destino: typeof b.destino === "string" ? b.destino : "",
    };
  } catch {
    return PANICO_PADRAO;
  }
}

export const panicoAtivo = () => {
  try {
    return localStorage.getItem(CHAVE_PANICO_ATIVO) === "1";
  } catch {
    return false;
  }
};

/** CSS que esconde os itens de menu (data-mod) dos módulos que somem. */
export function cssPanico(somem: string[]) {
  const sel = somem.map((s) => `[data-mod=${JSON.stringify(s || "painel")}]`).join(",");
  return sel ? `${sel}{display:none!important}` : "";
}

export function aplicarPanico() {
  const c = lerPanico();
  const ativo = panicoAtivo();
  let st = document.getElementById(ID_ESTILO);
  if (!st) {
    st = document.createElement("style");
    st.id = ID_ESTILO;
    document.head.appendChild(st);
  }
  st.textContent = ativo ? cssPanico(c.somem) + (rotaSome(location.pathname, c.somem) ? "main{visibility:hidden}" : "") : "";
  document.documentElement.toggleAttribute("data-panico", ativo);
}

export function salvarPanico(c: ConfigPanico) {
  localStorage.setItem(CHAVE_PANICO, JSON.stringify(c));
  aplicarPanico();
  window.dispatchEvent(new Event(EVENTO_PANICO));
}

/** Cookie que avisa o servidor (aí as coisas de negócio nem são enviadas para este aparelho). */
export const COOKIE_PANICO = "ct_panico";
export function definirPanicoAtivo(v: boolean) {
  if (v) localStorage.setItem(CHAVE_PANICO_ATIVO, "1");
  else localStorage.removeItem(CHAVE_PANICO_ATIVO);
  document.cookie = v ? `${COOKIE_PANICO}=1; path=/; max-age=31536000; samesite=lax; secure` : `${COOKIE_PANICO}=; path=/; max-age=0; samesite=lax; secure`;
  aplicarPanico();
  window.dispatchEvent(new Event(EVENTO_PANICO));
}

/** A tela atual é de um módulo que some? */
export function rotaSome(pathname: string, somem: string[]) {
  return somem.some((s) => (s === "" ? pathname === "/" : pathname === `/${s}` || pathname.startsWith(`/${s}/`)));
}

/** Texto do atalho a partir de uma tecla apertada (ex.: "Ctrl+Shift+X"). */
export function atalhoDe(e: KeyboardEvent | TeclaReact): string | null {
  const k = e.key;
  if (["Control", "Shift", "Alt", "Meta", "AltGraph"].includes(k)) return null;
  const partes = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Meta"].filter(Boolean) as string[];
  const tecla = k === " " ? "Espaço" : k.length === 1 ? k.toUpperCase() : k;
  return [...partes, tecla].join("+");
}

/**
 * Roda no <head> antes da pintura: com o pânico ligado, os menus já nascem escondidos
 * e, se a tela atual some, o conteúdo nem aparece (o componente redireciona em seguida).
 */
export const SCRIPT_PANICO = `(function(){try{var on=localStorage.getItem(${JSON.stringify(CHAVE_PANICO_ATIVO)})==="1";var ck=/(^|; )ct_panico=1/.test(document.cookie);if(on!==ck&&location.protocol==="https:"){document.cookie=on?"ct_panico=1; path=/; max-age=31536000; samesite=lax; secure":"ct_panico=; path=/; max-age=0; samesite=lax; secure";if(!sessionStorage.getItem("ct_panico_sync")){sessionStorage.setItem("ct_panico_sync","1");location.reload();return}}else sessionStorage.removeItem("ct_panico_sync");if(!on)return;var c=JSON.parse(localStorage.getItem(${JSON.stringify(CHAVE_PANICO)})||"{}");var s=Array.isArray(c.somem)?c.somem:[];var h=document.documentElement;h.setAttribute("data-panico","");var css=s.map(function(x){return "[data-mod="+JSON.stringify(x||"painel")+"]"}).join(",");var p=location.pathname;var some=s.some(function(x){return x===""?p==="/":(p==="/"+x||p.indexOf("/"+x+"/")===0)});if(some)css+=(css?"{display:none!important}":"")+"main{visibility:hidden}";else if(css)css+="{display:none!important}";var st=document.createElement("style");st.id=${JSON.stringify(ID_ESTILO)};st.textContent=css;document.head.appendChild(st);}catch(_){}})();`;
