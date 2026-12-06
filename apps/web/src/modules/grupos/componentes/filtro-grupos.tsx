"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, ListFilter } from "lucide-react";
import { cn } from "@/lib/cn";
import { SEM_CATEGORIA, SEM_LISTA, type FiltroGrupos, type Grupos } from "../tipos";

/**
 * Botão que abre as caixinhas de categorias e listas. Nada marcado = mostra tudo;
 * marcado = mostra só o que estiver em alguma das marcadas.
 */
export function FiltroGruposBotao({
  grupos,
  valor,
  mudar,
  className,
}: {
  grupos: Grupos;
  valor: FiltroGrupos;
  mudar: (v: FiltroGrupos) => void;
  className?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto]);

  const marcado = (k: string) => valor.includes(k);
  const alternar = (k: string) => mudar(marcado(k) ? valor.filter((x) => x !== k) : [...valor, k]);
  const nomeDe = (k: string) =>
    k === SEM_CATEGORIA
      ? "Sem categoria"
      : k === SEM_LISTA
        ? "Sem lista"
        : k.startsWith("c:")
          ? k.slice(2)
          : (grupos.listas.find((l) => l.id === k.slice(2))?.nome ?? "?");
  const rotulo = valor.length === 0 ? "Tudo" : valor.length === 1 ? nomeDe(valor[0]!) : `${valor.length} marcadas`;

  const caixa = (k: string, nome: string, n?: number) => (
    <label key={k} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-hover">
      <input type="checkbox" checked={marcado(k)} onChange={() => alternar(k)} />
      <span className="min-w-0 flex-1 truncate">{nome}</span>
      {n !== undefined && <span className="text-[11px] tabular-nums text-faint">{n}</span>}
    </label>
  );

  return (
    <div ref={ref} className={cn("relative", className)} data-nao-exportar>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        className={cn(
          "inline-flex max-w-56 items-center gap-1.5 rounded-lg border px-3 py-2 text-sm",
          valor.length ? "border-accent/50 bg-accent/10 text-accent" : "border-line bg-card text-muted",
        )}
      >
        <ListFilter size={15} />
        <span className="truncate">{rotulo}</span>
        <ChevronDown size={14} className={cn("shrink-0 transition-transform", aberto && "rotate-180")} />
      </button>
      {aberto && (
        <div className="absolute right-0 z-40 mt-1 max-h-[70vh] w-64 overflow-y-auto rounded-xl border border-line bg-panel p-2 shadow-2xl">
          <div className="mb-1 flex items-center justify-between px-2">
            <span className="text-[11px] text-faint">Mostrar só o que está em:</span>
            {valor.length > 0 && (
              <button type="button" onClick={() => mudar([])} className="text-[11px] text-accent hover:underline">
                Limpar
              </button>
            )}
          </div>
          <div className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-faint">Listas</div>
          {grupos.listas.map((l) => (
            caixa(`l:${l.id}`, l.nome, l.produtos.length)
          ))}
          {caixa(SEM_LISTA, "Sem lista")}
          <div className="mt-2 px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-faint">Categorias</div>
          {grupos.categorias.map((c) => (
            caixa(`c:${c.nome}`, c.nome)
          ))}
          {caixa(SEM_CATEGORIA, "Sem categoria")}
          <Link href="/produtos/organizar" className="mt-2 block rounded-md px-2 py-1.5 text-xs text-accent hover:bg-hover">
            Organizar listas e categorias →
          </Link>
        </div>
      )}
    </div>
  );
}

const EVENTO = "ct-filtro-grupos";
const vazio: FiltroGrupos = [];
const cache = new Map<string, { bruto: string | null; v: FiltroGrupos }>();

/** Filtro guardado neste aparelho (ex.: o da Nova venda). */
export function useFiltroGuardado(chave: string): [FiltroGrupos, (v: FiltroGrupos) => void] {
  const v = useSyncExternalStore(
    (avisar) => {
      window.addEventListener("storage", avisar);
      window.addEventListener(EVENTO, avisar);
      return () => {
        window.removeEventListener("storage", avisar);
        window.removeEventListener(EVENTO, avisar);
      };
    },
    () => {
      const bruto = localStorage.getItem(chave);
      const c = cache.get(chave);
      if (c && c.bruto === bruto) return c.v;
      let v: FiltroGrupos = vazio;
      try {
        const x = bruto ? JSON.parse(bruto) : [];
        if (Array.isArray(x)) v = x.filter((k): k is string => typeof k === "string");
      } catch {}
      cache.set(chave, { bruto, v });
      return v;
    },
    () => vazio,
  );
  const mudar = (n: FiltroGrupos) => {
    localStorage.setItem(chave, JSON.stringify(n));
    window.dispatchEvent(new Event(EVENTO));
  };
  return [v, mudar];
}
