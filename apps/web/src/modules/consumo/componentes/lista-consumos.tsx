"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import { formatBRL, formatGrams } from "@ct/core";
import { ThOrdem, useOrdenacao, type OpcaoOrdem } from "@/components/ui/ordenacao";
import { cn } from "@/lib/cn";
import { formatData, hojeISO } from "@/lib/datas";
import { desfazerConsumo, refazerConsumo } from "../acoes";
import type { Consumo } from "../tipos";

const ORDEM: OpcaoOrdem<Consumo>[] = [
  { id: "data", rotulo: "Data", valor: (c) => c.data + c.created_at, padrao: "desc" },
  { id: "produto", rotulo: "Produto", valor: (c) => c.produto_nome },
  { id: "gramas", rotulo: "Quanto", valor: (c) => c.quantidade_dg, padrao: "desc" },
  { id: "custo", rotulo: "Custo", valor: (c) => c.custo_cents, padrao: "desc" },
  { id: "obs", rotulo: "Observação", valor: (c) => c.observacoes ?? "" },
];

const ORDEM_SEM_PRODUTO = ORDEM.filter((o) => o.id !== "produto");

function Desfazer({ c }: { c: Consumo }) {
  const [pendente, iniciar] = useTransition();
  return (
    <button
      type="button"
      disabled={pendente}
      onClick={() =>
        iniciar(async () => {
          const r = await desfazerConsumo(c.id);
          if ("erro" in r) return void toast.error(r.erro);
          toast(`Consumo desfeito: ${formatGrams(c.quantidade_dg)} voltaram ao estoque.`, {
            duration: 10_000,
            action: { label: "Refazer", onClick: () => void refazerConsumo(c.id).then((x) => "erro" in x && toast.error(x.erro)) },
          });
        })
      }
      className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[11px] text-muted hover:text-fg disabled:opacity-50"
    >
      <Undo2 size={12} /> {pendente ? "…" : "Desfazer"}
    </button>
  );
}

/** Lista do consumo, com totais do mês e de sempre. `semProduto` esconde a coluna (página do produto). */
export function ListaConsumos({ consumos, semProduto = false }: { consumos: Consumo[]; semProduto?: boolean }) {
  const [verDesfeitos, setVerDesfeitos] = useState(false);
  const ativos = useMemo(() => consumos.filter((c) => !c.desfeito_em), [consumos]);
  const linhas = verDesfeitos ? consumos : ativos;
  const ord = useOrdenacao(linhas, semProduto ? ORDEM_SEM_PRODUTO : ORDEM, "data");

  const mes = hojeISO().slice(0, 7);
  const doMes = ativos.filter((c) => c.data.startsWith(mes));
  const soma = (xs: Consumo[]) => ({ g: xs.reduce((s, c) => s + c.quantidade_dg, 0), r: xs.reduce((s, c) => s + c.custo_cents, 0) });
  const tm = soma(doMes);
  const tt = soma(ativos);
  const desfeitos = consumos.length - ativos.length;

  if (!consumos.length)
    return <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">Nenhum consumo registrado ainda.</p>;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl border border-line bg-card p-3">
          <p className="text-[11px] uppercase tracking-wide text-muted">Este mês</p>
          <p className="text-lg font-semibold tabular-nums">{formatGrams(tm.g)}</p>
          <p className="text-xs text-muted tabular-nums">custo {formatBRL(tm.r)} · {doMes.length}×</p>
        </div>
        <div className="rounded-xl border border-line bg-card p-3">
          <p className="text-[11px] uppercase tracking-wide text-muted">Desde o início</p>
          <p className="text-lg font-semibold tabular-nums">{formatGrams(tt.g)}</p>
          <p className="text-xs text-muted tabular-nums">custo {formatBRL(tt.r)} · {ativos.length}×</p>
        </div>
      </div>

      {desfeitos > 0 && (
        <button
          type="button"
          onClick={() => setVerDesfeitos((v) => !v)}
          className={cn("rounded-lg border px-3 py-1.5 text-xs", verDesfeitos ? "border-accent/50 bg-accent/10 text-accent" : "border-line bg-card text-muted")}
        >
          {verDesfeitos ? "Mostrando os desfeitos também" : `Mostrar desfeitos (${desfeitos})`}
        </button>
      )}

      <div className="overflow-x-auto rounded-xl border border-line bg-card">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="border-b border-line text-left">
            <tr>
              {(semProduto ? ORDEM_SEM_PRODUTO : ORDEM).map((o) => (
                <ThOrdem key={o.id} rotulo={o.rotulo} col={o.id} {...ord} className="px-3 py-2" />
              ))}
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {ord.ordenados.map((c) => (
              <tr key={c.id} className={cn("border-b border-line/60 last:border-0", c.desfeito_em && "opacity-50")}>
                <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted">{formatData(c.data)}</td>
                {!semProduto && (
                  <td className="px-3 py-2">
                    <Link href={`/produtos/${c.produto_id}`} className="font-medium hover:underline">
                      {c.produto_nome}
                    </Link>
                  </td>
                )}
                <td className="whitespace-nowrap px-3 py-2 tabular-nums">{formatGrams(c.quantidade_dg)}</td>
                <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted">{formatBRL(c.custo_cents)}</td>
                <td className="px-3 py-2 text-xs text-muted">{c.observacoes}</td>
                <td className="px-3 py-2 text-right">
                  {c.desfeito_em ? <span className="text-[11px] text-faint">desfeito</span> : <Desfazer c={c} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
