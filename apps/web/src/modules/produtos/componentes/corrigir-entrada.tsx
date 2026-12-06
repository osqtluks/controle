"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { formatBRL } from "@ct/core";
import { hojeISO } from "@/lib/datas";
import { corrigirEntrada } from "../acoes";
import { centsParaTexto, OpcoesVendas } from "./campos-preco";

/** "Corrigir" numa entrada: valor pago e data. O que já saiu dela tem o custo recalculado. */
export function CorrigirEntrada({ loteId, custo, data, prazo }: { loteId: string; custo: number; data: string; prazo: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [total, setTotal] = useState(centsParaTexto(custo));
  const [dia, setDia] = useState(data);
  const [vendas, setVendas] = useState("todas");
  const [pendente, iniciar] = useTransition();

  function salvar() {
    iniciar(async () => {
      const r = await corrigirEntrada(loteId, total, dia, vendas);
      if ("erro" in r) return void toast.error(r.erro);
      setAberto(false);
      const quais = vendas === "todas" ? "das vendas e do consumo dela foi recalculado" : vendas === "nenhuma" ? "do estoque e do consumo foi recalculado; vendas já feitas ficaram como estavam" : `das vendas dos últimos ${vendas} dias e do consumo foi recalculado`;
      toast.success(`Entrada corrigida. O custo ${quais}.`, {
        duration: 10_000,
        action: { label: "Desfazer", onClick: () => void corrigirEntrada(loteId, centsParaTexto(custo), data, vendas).then((x) => "erro" in x && toast.error(x.erro)) },
      });
    });
  }

  if (!aberto)
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        title="Corrigir valor pago e data"
        className={
          custo === 0
            ? "inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-[11px] text-amber-200"
            : "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-faint hover:text-fg"
        }
      >
        <Pencil size={11} /> {custo === 0 ? "sem custo: corrigir" : "corrigir"}
      </button>
    );

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/5 p-1.5 text-xs">
      <label className="inline-flex items-center gap-1">
        Pago R$
        <input
          autoFocus
          inputMode="decimal"
          value={total}
          disabled={prazo}
          onChange={(e) => setTotal(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && salvar()}
          title={prazo ? "Entrada a prazo: o valor fica como está (tem conta a pagar ligada)" : undefined}
          className="w-24 rounded-md border border-line bg-bg px-1.5 py-1 text-right tabular-nums disabled:opacity-50"
        />
      </label>
      <input type="date" max={hojeISO()} value={dia} onChange={(e) => setDia(e.target.value)} className="rounded-md border border-line bg-bg px-1.5 py-1" />
      <button type="button" onClick={salvar} disabled={pendente} className="rounded-md bg-accent px-2 py-1 font-semibold text-black disabled:opacity-50">
        {pendente ? "…" : "Salvar"}
      </button>
      <button type="button" onClick={() => setAberto(false)} className="text-muted underline">
        cancelar
      </button>
      {!prazo && total.trim() !== centsParaTexto(custo) && (
        <OpcoesVendas value={vendas} onChange={setVendas} className="w-full rounded-md border border-line bg-bg px-1.5 py-1" />
      )}
      {custo !== 0 && <span className="w-full text-[10px] text-faint">Antes: {formatBRL(custo)}</span>}
    </div>
  );
}
