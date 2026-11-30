"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

export interface Barra {
  chave: string;
  rotulo: string;
  /** Rótulo curto no eixo (padrão: o rótulo). */
  eixo?: string;
  valor: number;
  /** Linhas do tooltip. */
  dica: string[];
  destaque?: boolean;
}

/**
 * Barras verticais simples (uma série, uma cor): marcas finas com topo arredondado,
 * grade discreta, rótulos de eixo esparsos e tooltip ao passar o mouse/tocar.
 */
/** Centavos → "R$ 950" / "R$ 12 mil". */
const formatar = (v: number) => (v >= 100000 ? `R$ ${(v / 100000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : `R$ ${Math.round(v / 100)}`);

export function GraficoBarras({ barras, altura = 180 }: { barras: Barra[]; altura?: number }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const max = Math.max(1, ...barras.map((b) => b.valor));
  // grade em 3 linhas "redondas"
  const passo = (() => {
    const bruto = max / 3;
    const mag = 10 ** Math.floor(Math.log10(bruto));
    return Math.ceil(bruto / mag) * mag;
  })();
  const topo = passo * 3;
  const n = barras.length;
  const cadaRotulo = Math.max(1, Math.ceil(n / 10));
  const b = ativo !== null ? barras[ativo] : null;

  return (
    <div className="relative">
      <div className="flex gap-2">
        <div className="relative w-14 shrink-0 text-right text-[10px] tabular-nums text-faint" style={{ height: altura }}>
          {[3, 2, 1, 0].map((k) => (
            <span key={k} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - k / 3) * 100}%` }}>
              {formatar(passo * k)}
            </span>
          ))}
        </div>
        <div className="relative flex-1" style={{ height: altura }} onMouseLeave={() => setAtivo(null)}>
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="absolute inset-x-0 border-t border-white/[0.06]" style={{ top: `${(k / 3) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {barras.map((x, i) => (
              <button
                key={x.chave}
                type="button"
                aria-label={`${x.rotulo}: ${formatar(x.valor)}`}
                onMouseEnter={() => setAtivo(i)}
                onFocus={() => setAtivo(i)}
                onClick={() => setAtivo(i)}
                className="group flex h-full min-w-0 flex-1 items-end"
              >
                <span
                  className={cn(
                    "w-full rounded-t-[4px] transition-colors",
                    x.destaque ? "bg-emerald-300" : "bg-emerald-500/70",
                    ativo === i ? "bg-emerald-300" : "group-hover:bg-emerald-400",
                  )}
                  style={{ height: x.valor > 0 ? `max(2px, ${(x.valor / topo) * 100}%)` : 0 }}
                />
              </button>
            ))}
          </div>
          {b && ativo !== null && (
            <div
              className={cn(
                "pointer-events-none absolute z-10 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs shadow-lg",
                // perto das bordas, encosta para dentro em vez de centralizar
                (ativo + 0.5) / n > 0.75 ? "-translate-x-full" : (ativo + 0.5) / n < 0.25 ? "" : "-translate-x-1/2",
              )}
              style={{ left: `${((ativo + 0.5) / n) * 100}%`, bottom: `min(calc(${Math.min(100, (b.valor / topo) * 100)}% + 8px), calc(100% - 70px))` }}
            >
              <div className="whitespace-nowrap font-semibold">{b.rotulo}</div>
              {b.dica.map((d) => (
                <div key={d} className="whitespace-nowrap text-muted">
                  {d}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="ml-16 mt-1 flex gap-[2px] text-[10px] text-faint">
        {barras.map((x, i) => (
          <span key={x.chave} className="min-w-0 flex-1 truncate text-center">
            {i % cadaRotulo === 0 ? (x.eixo ?? x.rotulo) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
