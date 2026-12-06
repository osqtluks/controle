"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { buscar } from "../acoes";
import { ABRIR_BUSCA, type ResultadoBusca } from "../tipos";

/** Está digitando em algum campo? (aí "/" é letra, não atalho) */
const digitando = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
};

/** Busca em tudo: Ctrl+K (ou Cmd+K, ou "/") abre; setas escolhem; Enter abre; Esc fecha. */
export function BuscaGlobal() {
  const router = useRouter();
  const [aberta, setAberta] = useState(false);
  const [q, setQ] = useState("");
  // Resposta guardada junto com o texto que a gerou: assim "procurando" e "curto demais" saem do próprio texto.
  const [resposta, setResposta] = useState<{ q: string; res: ResultadoBusca[] }>({ q: "", res: [] });
  const [sel, setSel] = useState(0);
  const pedido = useRef(0);
  const curto = q.trim().length < 2 && !/^#?\d+$/.test(q.trim());
  const res = curto ? [] : resposta.res;
  const carregando = !curto && resposta.q !== q;

  useEffect(() => {
    const abrir = () => setAberta(true);
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAberta((a) => !a);
      } else if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !digitando(e)) {
        e.preventDefault();
        setAberta(true);
      }
    };
    window.addEventListener(ABRIR_BUSCA, abrir);
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener(ABRIR_BUSCA, abrir);
      window.removeEventListener("keydown", tecla);
    };
  }, []);

  // Busca com uma pausinha depois de digitar; resposta velha não sobrescreve a nova.
  useEffect(() => {
    const n = ++pedido.current;
    if (!aberta || curto) return;
    const t = setTimeout(async () => {
      const r = await buscar(q).catch(() => []);
      if (n !== pedido.current) return;
      setResposta({ q, res: r });
      setSel(0);
    }, 200);
    return () => clearTimeout(t);
  }, [q, aberta, curto]);

  useEffect(() => {
    if (!aberta) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, [aberta]);

  function fechar() {
    setAberta(false);
    setQ("");
    setResposta({ q: "", res: [] });
  }

  function ir(r: ResultadoBusca | undefined) {
    if (!r) return;
    fechar();
    router.push(r.href);
  }

  if (!aberta) return null;
  let grupoAnterior = "";
  return (
    <div role="dialog" aria-modal="true" aria-label="Buscar" className="fixed inset-0 z-[90] flex items-start justify-center bg-black/70 p-3 pt-[10vh]" onClick={fechar}>
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search size={20} className="shrink-0 text-muted" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") fechar();
              else if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((s) => Math.min(res.length - 1, s + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((s) => Math.max(0, s - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                ir(res[sel]);
              }
            }}
            placeholder="Pessoa, produto, conta, lembrete, #número ou 12/11…"
            aria-label="O que você procura"
            className="w-full bg-transparent py-4 text-base outline-none placeholder:text-faint"
          />
          <button type="button" onClick={fechar} aria-label="Fechar" className="rounded-md p-1 text-muted hover:text-fg">
            <X size={20} />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {res.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted">
              {carregando ? "Procurando…" : q.trim().length < 2 ? "Digite pelo menos 2 letras. Venda e conta também por número (#12) ou data (12/11)." : "Nada encontrado."}
            </p>
          ) : (
            res.map((r, i) => {
              const titulo = r.grupo !== grupoAnterior ? r.grupo : null;
              grupoAnterior = r.grupo;
              return (
                <div key={`${r.href}-${i}`}>
                  {titulo && <div className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted">{titulo}</div>}
                  <button
                    type="button"
                    onMouseEnter={() => setSel(i)}
                    onClick={() => ir(r)}
                    className={cn("block w-full rounded-lg px-3 py-2.5 text-left", i === sel ? "bg-accent/15 ring-1 ring-accent/40" : "hover:bg-hover")}
                  >
                    <div className="text-base font-medium">{r.titulo}</div>
                    {r.sub && <div className="text-sm text-muted">{r.sub}</div>}
                  </button>
                </div>
              );
            })
          )}
        </div>
        <div className="hidden border-t border-line px-4 py-2 text-xs text-muted sm:block">
          <b>↑ ↓</b> escolher · <b>Enter</b> abrir · <b>Esc</b> fechar · <b>Ctrl+K</b> ou <b>/</b> abre de qualquer tela
        </div>
      </div>
    </div>
  );
}
