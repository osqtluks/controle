"use client";

import { useState, useTransition } from "react";
import { Scale } from "lucide-react";
import { toast } from "sonner";
import { formatGrams } from "@ct/core";
import { conferirEstoque } from "../acoes";

/**
 * "Conferi na balança": digita quanto tem e o sistema registra a diferença como ajuste
 * (tira dos lotes mais antigos; nada é apagado). Para corrigir de novo, é só conferir outra vez.
 */
export function ConferirEstoque({ produtoId, estoqueDg }: { produtoId: string; estoqueDg: number }) {
  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState("");
  const [pendente, iniciar] = useTransition();

  function salvar() {
    iniciar(async () => {
      const r = await conferirEstoque(produtoId, valor);
      if ("erro" in r) return void toast.error(r.erro);
      setAberto(false);
      setValor("");
      if (r.diferenca === 0) toast("Estoque já estava certo.");
      else toast.success(`Estoque corrigido: ${r.diferenca > 0 ? "+" : "−"}${formatGrams(Math.abs(r.diferenca))}.`);
    });
  }

  if (!aberto)
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-fg"
      >
        <Scale size={14} /> Conferir na balança
      </button>
    );

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-accent/30 bg-accent/5 p-2 text-sm">
      <span className="text-xs text-muted">O sistema diz {formatGrams(estoqueDg)}. Tenho agora:</span>
      <span className="inline-flex items-center gap-1">
        <input
          autoFocus
          inputMode="decimal"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && salvar()}
          placeholder="71,38"
          aria-label="Quanto tem agora, em gramas"
          className="w-24 rounded-lg border border-line bg-bg px-2 py-1.5 text-right tabular-nums"
        />
        <span className="text-xs text-muted">g</span>
      </span>
      <button type="button" onClick={salvar} disabled={pendente || !valor.trim()} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-50">
        {pendente ? "Salvando…" : "Corrigir"}
      </button>
      <button type="button" onClick={() => setAberto(false)} className="text-xs text-muted underline">
        cancelar
      </button>
    </div>
  );
}
