"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { apagarRascunhosForm, lerRascunhosForm, salvarRascunhoForm } from "../acoes";
import type { DadosFormulario } from "../tipos";

type Campo = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const FORA = new Set(["password", "file", "hidden", "search", "submit", "button", "reset", "image"]);

/** Grupos que guardam rascunho: todo <form> e todo bloco marcado com data-rascunho="nome". */
function grupos(): Element[] {
  return [...document.querySelectorAll("form, [data-rascunho]")].filter(
    (g) => !g.closest("[data-sem-rascunho]") && !(g.tagName === "FORM" && g.parentElement?.closest("[data-rascunho]")),
  );
}

function campos(g: Element): Campo[] {
  return [...g.querySelectorAll<Campo>("input, textarea, select")].filter(
    (c) => !c.closest("[data-sem-rascunho]") && !(c instanceof HTMLInputElement && FORA.has(c.type)) && c.autocomplete !== "one-time-code",
  );
}

const assinatura = (c: Campo) => `${c.tagName}:${c instanceof HTMLInputElement ? c.type : ""}:${c.name}`;
const valor = (c: Campo): string | boolean => (c instanceof HTMLInputElement && (c.type === "checkbox" || c.type === "radio") ? c.checked : c.value);

function foto(g: Element): DadosFormulario {
  const cs = campos(g);
  return { a: cs.map(assinatura), v: cs.map(valor) };
}

/** Põe um valor no campo do jeito que o React percebe (como se tivesse digitado). */
function por(c: Campo, v: string | boolean) {
  if (c instanceof HTMLInputElement && (c.type === "checkbox" || c.type === "radio")) {
    if (c.checked !== v) c.click();
    return;
  }
  if (c.value === v) return;
  const proto = c instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : c instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(c, String(v));
  c.dispatchEvent(new Event(c instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** O que foi digitado há pouco (vale entre telas: o aviso de "salvo" pode chegar depois de mudar de página). */
const recentes = new Map<string, number>();

/**
 * Tudo que você digita fica guardado: salva no banco enquanto digita (por tela e por formulário) e,
 * ao voltar na tela — mesmo depois de sair, trancar ou trocar de aparelho —, devolve o que estava lá.
 * Some sozinho quando o formulário é salvo. Campos de senha e busca nunca são guardados.
 */
export function RascunhosFormularios() {
  const pathname = usePathname();

  useEffect(() => {
    const pagina = `f:${location.pathname}${location.search}`;
    const chaves = new Map<Element, string>();
    const iniciais = new Map<string, DadosFormulario>(); // como o formulário abriu (para "Limpar")
    const mexidos = new Set<string>(); // você já digitou aqui nesta visita: nunca sobrescrever
    const tratados = new Set<string>();
    const enviados = new Map<string, number>(); // chave → quando mandou salvar
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const ultima = new Map<string, DadosFormulario>(); // última foto de cada formulário com salvamento pendente
    let salvos: Record<string, DadosFormulario> | null = null;
    let vivo = true;

    const chaveDe = (g: Element) => {
      let k = chaves.get(g);
      if (k) return k;
      const nome = g.getAttribute("data-rascunho");
      if (nome) k = `${pagina}#${nome}`;
      else {
        const forms = grupos().filter((x) => x.tagName === "FORM" && !x.hasAttribute("data-rascunho"));
        k = `${pagina}#form${Math.max(0, forms.indexOf(g))}`;
      }
      chaves.set(g, k);
      return k;
    };

    async function devolver(g: Element, k: string, salvo: DadosFormulario) {
      tratados.add(k);
      const inicial = foto(g);
      iniciais.set(k, inicial);
      let mudou = false;
      // Em passos: escolher uma opção pode fazer aparecer campos novos (que também estavam preenchidos).
      for (let passo = 0; passo < 6 && vivo && !mexidos.has(k); passo++) {
        const cs = campos(g);
        let avancou = false;
        for (let i = 0; i < cs.length && i < salvo.a.length; i++) {
          if (assinatura(cs[i]!) !== salvo.a[i]) break;
          if (valor(cs[i]!) !== salvo.v[i]) {
            por(cs[i]!, salvo.v[i]!);
            avancou = mudou = true;
          }
        }
        if (!avancou) break;
        await espera(60);
      }
      if (!mudou || !vivo) return;
      toast("Voltou o que você tinha digitado aqui.", {
        duration: 6_000,
        action: {
          label: "Limpar",
          onClick: () => {
            mexidos.add(k);
            const cs = campos(g);
            inicial.v.forEach((v, i) => cs[i] && assinatura(cs[i]!) === inicial.a[i] && por(cs[i]!, v));
            void apagarRascunhosForm([k]);
          },
        },
      });
    }

    function olhar() {
      if (!salvos) return;
      for (const g of grupos()) {
        const k = chaveDe(g);
        if (tratados.has(k) || mexidos.has(k)) continue;
        const s = salvos[k];
        if (!s) {
          if (!iniciais.has(k)) iniciais.set(k, foto(g));
          continue;
        }
        const cs = campos(g);
        if (!cs.length || assinatura(cs[0]!) !== s.a[0]) continue; // ainda carregando
        void devolver(g, k, s);
      }
      // Formulário enviado que sumiu da tela = salvou: o rascunho não serve mais.
      const vivos = new Set(grupos().map(chaveDe));
      const feitos = [...enviados.keys()].filter((k) => !vivos.has(k));
      if (feitos.length) {
        feitos.forEach((k) => enviados.delete(k));
        void apagarRascunhosForm(feitos);
      }
    }

    function guardar(g: Element) {
      const k = chaveDe(g);
      clearTimeout(timers.get(k));
      timers.set(
        k,
        setTimeout(() => {
          timers.delete(k);
          ultima.delete(k);
          if (!g.isConnected) return;
          const f = foto(g);
          const ini = iniciais.get(k);
          const igual = ini && ini.a.join("|") === f.a.join("|") && ini.v.every((v, i) => v === f.v[i]);
          if (igual || f.v.every((v) => v === "" || v === false)) void apagarRascunhosForm([k]);
          else void salvarRascunhoForm(k, f);
        }, 700),
      );
    }

    const digitou = (e: Event) => {
      if (!e.isTrusted) return;
      const alvo = e.target as Element | null;
      if (!alvo || alvo.closest("[data-sem-rascunho]")) return;
      const g = grupos().find((x) => x.contains(alvo));
      if (!g) return;
      const k = chaveDe(g);
      if (!iniciais.has(k)) iniciais.set(k, foto(g));
      mexidos.add(k);
      recentes.set(k, Date.now());
      ultima.set(k, foto(g));
      guardar(g);
    };
    const enviou = (e: Event) => {
      const g = e.target as Element;
      if (!(g instanceof HTMLFormElement)) return;
      const dono = grupos().find((x) => x.contains(g));
      if (!dono) return;
      const k = chaveDe(dono);
      enviados.set(k, Date.now());
      // Salvou e o formulário voltou ao começo (ou sumiu) = não precisa mais do rascunho. Deu erro e ficou preenchido = guarda.
      for (const ms of [1_500, 4_000])
        setTimeout(() => {
          if (!enviados.has(k)) return;
          const ini = iniciais.get(k);
          const f = dono.isConnected ? foto(dono) : null;
          const voltou = !f || (ini && ini.a.join("|") === f.a.join("|") && ini.v.every((v, i) => v === f.v[i])) || f.v.every((v) => v === "" || v === false);
          if (!voltou) return;
          enviados.delete(k);
          clearTimeout(timers.get(k));
          timers.delete(k);
          ultima.delete(k);
          void apagarRascunhosForm([k]);
        }, ms);
    };
    // Aviso de sucesso ("Venda registrada", "Conta criada"…) = o que estava digitado foi salvo de verdade.
    const sucesso = new MutationObserver((ms) => {
      for (const m of ms)
        for (const n of m.addedNodes)
          if (n instanceof HTMLElement && (n.matches('[data-sonner-toast][data-type="success"]') || n.querySelector('[data-sonner-toast][data-type="success"]'))) {
            const agora = Date.now();
            const ks = [...new Set([...mexidos].filter((k) => k.startsWith(`${pagina}#`)).concat([...recentes].filter(([, t]) => agora - t < 120_000).map(([k]) => k)))];
            ks.forEach((k) => recentes.delete(k));
            ks.forEach((k) => {
              clearTimeout(timers.get(k));
              timers.delete(k);
              ultima.delete(k);
            });
            void apagarRascunhosForm(ks);
            for (const g of grupos()) {
              const k = chaveDe(g);
              if (ks.includes(k)) iniciais.set(k, foto(g));
            }
          }
    });
    let agenda: ReturnType<typeof setTimeout> | undefined;
    const mudou = new MutationObserver(() => {
      clearTimeout(agenda);
      agenda = setTimeout(olhar, 150);
    });

    void lerRascunhosForm(pagina)
      .catch(() => ({}))
      .then((r) => {
        if (!vivo) return;
        salvos = r;
        olhar();
      });
    document.addEventListener("input", digitou, true);
    document.addEventListener("change", digitou, true);
    document.addEventListener("submit", enviou, true);
    mudou.observe(document.body, { childList: true, subtree: true });
    sucesso.observe(document.body, { childList: true, subtree: true });

    return () => {
      vivo = false;
      clearTimeout(agenda);
      document.removeEventListener("input", digitou, true);
      document.removeEventListener("change", digitou, true);
      document.removeEventListener("submit", enviou, true);
      mudou.disconnect();
      sucesso.disconnect();
      // Saiu da tela logo depois de enviar = salvou. O resto que estava esperando para salvar, salva agora.
      const feitos = [...enviados.keys()];
      if (feitos.length) void apagarRascunhosForm(feitos);
      for (const [k, t] of timers) {
        clearTimeout(t);
        const f = ultima.get(k);
        if (f && !enviados.has(k)) void salvarRascunhoForm(k, f);
      }
    };
  }, [pathname]);

  return null;
}
