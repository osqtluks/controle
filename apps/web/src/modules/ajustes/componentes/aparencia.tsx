"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { DialogoSenha } from "@/modules/acesso/componentes/dialogo-senha";
import { cn } from "@/lib/cn";
import { APARENCIA_PADRAO, lerAparencia, salvarAparencia, type Aparencia, type Densidade } from "@/lib/aparencia";
import { Interruptor, LinhaAjuste, Pilulas } from "./controles";

/** Desenhinho de cada densidade (como o "Nível de zoom"). */
function Miniatura({ d, ativa }: { d: Densidade; ativa: boolean }) {
  const cols = d === "denso" ? 5 : d === "padrao" ? 4 : d === "amplo" ? 3 : 2;
  const linhas = d === "denso" ? 3 : d === "padrao" ? 2 : 2;
  return (
    <div className={cn("w-24 rounded-md border p-1.5", ativa ? "border-accent" : "border-line")}>
      <div className={cn("mb-1 h-1.5 rounded-sm", ativa ? "bg-accent" : "bg-white/20")} />
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {Array.from({ length: cols * linhas }, (_, i) => (
          <div key={i} className={cn("rounded-sm", ativa ? "bg-accent/70" : "bg-white/15")} style={{ height: d === "grande" ? 17 : d === "amplo" ? 14 : d === "padrao" ? 11 : 8 }} />
        ))}
      </div>
    </div>
  );
}

const DENSIDADES: { v: Densidade; r: string; pct: string }[] = [
  { v: "denso", r: "Fino (padrão)", pct: "87,5%" },
  { v: "padrao", r: "Médio", pct: "100%" },
  { v: "amplo", r: "Amplo", pct: "112,5%" },
  { v: "grande", r: "Letra grande", pct: "125%" },
];

export function AjustesAparencia() {
  const [a, setA] = useState<Aparencia>(APARENCIA_PADRAO);
  useEffect(() => {
    const ler = () => setA(lerAparencia());
    ler();
    window.addEventListener("ct-aparencia", ler);
    return () => window.removeEventListener("ct-aparencia", ler);
  }, []);
  const mudar = (n: Partial<Aparencia>) => salvarAparencia({ ...a, ...n });

  return (
    <div className="divide-y divide-line">
      <LinhaAjuste
        titulo="Leitura fácil"
        descricao="Letras pequenas ficam maiores (nada abaixo de 14 px). Os textos já têm contraste alto (padrão AAA, para quem não enxerga bem de perto). Vale só para este aparelho."
      >
        <Interruptor rotulo="Leitura fácil" ligado={a.leitura} onMudar={(v) => mudar({ leitura: v })} />
      </LinhaAjuste>
      <LinhaAjuste
        titulo="Modo discreto"
        descricao="Borra a tela para quando tem alguém olhando. No PC, passe o mouse para ver; liga e desliga com Alt + D. No celular, use o olhinho (pede a senha rápida para mostrar)."
      >
        <Interruptor rotulo="Modo discreto" ligado={a.discreto} onMudar={(v) => mudar({ discreto: v })} />
      </LinhaAjuste>
      <LinhaAjuste titulo="O que borrar" descricao="Blocos inteiros borra cada card/tabela de uma vez.">
        <Pilulas
          rotulo="O que borrar"
          valor={a.alvo}
          onMudar={(v) => mudar({ alvo: v })}
          opcoes={[
            { v: "numeros", r: "Só números" },
            { v: "textos", r: "Só textos" },
            { v: "ambos", r: "Números e textos" },
            { v: "blocos", r: "Blocos inteiros" },
          ]}
        />
      </LinhaAjuste>
      <LinhaAjuste titulo="Tema" descricao="Automático segue o celular ou o computador (claro de dia, escuro à noite, se estiver configurado assim).">
        <Pilulas
          rotulo="Tema"
          valor={a.tema}
          onMudar={(v) => mudar({ tema: v })}
          opcoes={[
            { v: "auto", r: "Automático" },
            { v: "escuro", r: "Escuro" },
            { v: "claro", r: "Claro" },
          ]}
        />
      </LinhaAjuste>
      <div className="py-3">
        <div className="text-sm font-medium">Tamanho da tela</div>
        <div className="mb-3 text-xs text-muted">Denso cabe mais coisa; Amplo e Letra grande deixam tudo maior para ler sem esforço. Vale só para este aparelho.</div>
        <div role="radiogroup" aria-label="Tamanho da tela" className="flex flex-wrap gap-3">
          {DENSIDADES.map((d) => (
            <button
              key={d.v}
              type="button"
              role="radio"
              aria-checked={a.densidade === d.v}
              onClick={() => mudar({ densidade: d.v })}
              className={cn("flex flex-col items-center gap-1.5 rounded-xl border p-2 text-xs", a.densidade === d.v ? "border-accent/60 bg-accent/5 text-fg" : "border-transparent text-muted hover:text-fg")}
            >
              <Miniatura d={d.v} ativa={a.densidade === d.v} />
              <span className="font-medium">{d.r}</span>
              <span className="text-xs text-faint">{d.pct}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Marca com data-valor todo elemento cujo texto próprio tem "R$" (o CSS do modo discreto borra esses). */
function marcarValores(raiz: Node) {
  const andador = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = andador.nextNode(); n; n = andador.nextNode()) {
    const el = n.parentElement;
    if (el && !el.hasAttribute("data-valor") && n.nodeValue?.includes("R$")) el.setAttribute("data-valor", "");
  }
}

/** Atalho global Alt + D liga/desliga o modo discreto (montado no layout da área logada). */
export function AtalhoDiscreto() {
  const [discreto, setDiscreto] = useState(false);
  useEffect(() => {
    const ler = () => setDiscreto(lerAparencia().discreto);
    ler();
    window.addEventListener("ct-aparencia", ler);
    return () => window.removeEventListener("ct-aparencia", ler);
  }, []);
  // Só marca os valores com o modo discreto ligado (marcar mexe no HTML; desligado, não toca em nada).
  useEffect(() => {
    if (!discreto) return;
    marcarValores(document.body);
    const obs = new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === "characterData") marcarValores(m.target.parentNode ?? m.target);
        else m.addedNodes.forEach(marcarValores);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => obs.disconnect();
  }, [discreto]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === "d" || e.key === "D")) {
        e.preventDefault();
        const a = lerAparencia();
        salvarAparencia({ ...a, discreto: !a.discreto });
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  return null;
}

/**
 * Celular: olhinho flutuante. Aberto = mostrando; fechado = escondido (modo discreto).
 * Para MOSTRAR pede a senha rápida (camada extra no celular); para esconder, é só tocar.
 */
export function OlhoDiscreto() {
  const [discreto, setDiscreto] = useState(false);
  const [pedindo, setPedindo] = useState(false);
  useEffect(() => {
    const ler = () => setDiscreto(lerAparencia().discreto);
    ler();
    window.addEventListener("ct-aparencia", ler);
    window.addEventListener("storage", ler);
    return () => {
      window.removeEventListener("ct-aparencia", ler);
      window.removeEventListener("storage", ler);
    };
  }, []);
  const mostrar = () => {
    setPedindo(false);
    salvarAparencia({ ...lerAparencia(), discreto: false });
  };
  return (
    <>
      <button
        type="button"
        onClick={() => (discreto ? setPedindo(true) : salvarAparencia({ ...lerAparencia(), discreto: true }))}
        aria-label={discreto ? "Mostrar os números" : "Esconder os números"}
        className={cn(
          "fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-3 z-30 grid size-11 place-items-center rounded-full border shadow-lg backdrop-blur md:hidden",
          discreto ? "border-line bg-panel/90 text-muted" : "border-accent/40 bg-panel/90 text-accent",
        )}
      >
        {discreto ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>
      {pedindo && <DialogoSenha motivo="Senha rápida para mostrar os números" aoLiberar={mostrar} aoFechar={() => setPedindo(false)} />}
    </>
  );
}
