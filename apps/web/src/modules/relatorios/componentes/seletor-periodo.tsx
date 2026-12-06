"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ROTULO_PRESET, type Preset } from "@ct/core";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/cn";

export function SeletorPeriodo({ atual, de, ate }: { atual: Preset; de: string; ate: string }) {
  const router = useRouter();
  const [d1, setD1] = useState(de);
  const [d2, setD2] = useState(ate);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-card p-1">
        {(Object.keys(ROTULO_PRESET) as Exclude<Preset, "custom">[]).map((p) => (
          <Link
            key={p}
            href={`/relatorios?p=${p}`}
            className={cn("rounded-md px-2.5 py-1.5 text-sm", atual === p ? "bg-hover font-medium text-fg" : "text-muted hover:text-fg")}
          >
            {ROTULO_PRESET[p]}
          </Link>
        ))}
      </div>
      <form data-sem-rascunho
        className={cn("flex items-center gap-1 rounded-lg border p-1", atual === "custom" ? "border-accent/50" : "border-line")}
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/relatorios?p=custom&de=${d1}&ate=${d2}`);
        }}
      >
        <Input type="date" value={d1} onChange={(e) => setD1(e.target.value)} className="w-36 py-1" />
        <span className="text-xs text-faint">até</span>
        <Input type="date" value={d2} onChange={(e) => setD2(e.target.value)} className="w-36 py-1" />
        <button type="submit" className="rounded-md bg-hover px-2.5 py-1.5 text-sm">
          Ver
        </button>
      </form>
    </div>
  );
}
