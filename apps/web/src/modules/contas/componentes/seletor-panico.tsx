"use client";

import { Briefcase, House } from "lucide-react";
import { cn } from "@/lib/cn";

/** Negócio (some no modo pânico) ou Pessoal (continua aparecendo). */
export function SeletorPanico({ valor, mudar }: { valor: boolean; mudar: (v: boolean) => void }) {
  const op = (sim: boolean, Icone: typeof House, titulo: string, sub: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={valor === sim}
      onClick={() => mudar(sim)}
      className={cn(
        "flex flex-1 items-start gap-2 rounded-lg border px-3 py-2 text-left",
        valor === sim ? (sim ? "border-red-400/50 bg-red-500/10" : "border-emerald-400/50 bg-emerald-500/10") : "border-line text-muted hover:text-fg",
      )}
    >
      <Icone size={16} className="mt-0.5 shrink-0" />
      <span>
        <span className="block text-sm font-medium">{titulo}</span>
        <span className="block text-[11px] text-muted">{sub}</span>
      </span>
    </button>
  );
  return (
    <div role="radiogroup" aria-label="Some no modo pânico?" className="flex gap-2">
      {op(true, Briefcase, "Negócio", "some no modo pânico")}
      {op(false, House, "Pessoal", "continua aparecendo")}
    </div>
  );
}
