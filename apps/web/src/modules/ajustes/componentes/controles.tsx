"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Uma linha de ajuste: título e explicação à esquerda, controle à direita (no estilo dos apps de música). */
export function LinhaAjuste({ titulo, descricao, children }: { titulo: ReactNode; descricao?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-64">
        <div className="text-sm font-medium">{titulo}</div>
        {descricao && <div className="text-xs text-muted">{descricao}</div>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}

/** Interruptor liga/desliga. */
export function Interruptor({ ligado, onMudar, rotulo, desabilitado }: { ligado: boolean; onMudar: (v: boolean) => void; rotulo: string; desabilitado?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      disabled={desabilitado}
      onClick={() => onMudar(!ligado)}
      className={cn(
        "relative h-6 w-11 rounded-full transition-colors disabled:opacity-40",
        ligado ? "bg-accent" : "bg-white/15",
      )}
    >
      <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", ligado ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

/** Seletor em pílulas (poucas opções). */
export function Pilulas<T extends string | number>({
  opcoes,
  valor,
  onMudar,
  rotulo,
  desabilitado,
}: {
  opcoes: { v: T; r: string }[];
  valor: T;
  onMudar: (v: T) => void;
  rotulo: string;
  desabilitado?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className={cn("inline-flex rounded-lg border border-line p-0.5", desabilitado && "opacity-40")}>
      {opcoes.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          role="radio"
          aria-checked={valor === o.v}
          disabled={desabilitado}
          onClick={() => onMudar(o.v)}
          className={cn("rounded-md px-3 py-1 text-xs", valor === o.v ? "bg-accent font-semibold text-black" : "text-muted hover:text-fg")}
        >
          {o.r}
        </button>
      ))}
    </div>
  );
}
