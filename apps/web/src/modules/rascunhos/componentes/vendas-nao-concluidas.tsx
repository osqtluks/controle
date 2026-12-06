"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Archive, ArchiveRestore, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatBRL } from "@ct/core";
import { ControleOrdem, useOrdenacao, type OpcaoOrdem } from "@/components/ui/ordenacao";
import { formatDataHora } from "@/lib/datas";
import { arquivarVendaNaoConcluida, desfazerExclusaoRascunho, excluirVendaNaoConcluida } from "../acoes";
import type { RascunhoVenda } from "../tipos";

const ORDEM: OpcaoOrdem<RascunhoVenda>[] = [
  { id: "quando", rotulo: "Última mexida", valor: (r) => r.updated_at, padrao: "desc" },
  { id: "inicio", rotulo: "Começada em", valor: (r) => r.created_at, padrao: "desc" },
  { id: "total", rotulo: "Valor", valor: (r) => r.resumo.total_cents ?? 0, padrao: "desc" },
  { id: "cliente", rotulo: "Cliente", valor: (r) => r.resumo.cliente ?? "" },
  { id: "itens", rotulo: "Itens", valor: (r) => r.resumo.itens ?? 0, padrao: "desc" },
];

const botao = "inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs hover:bg-hover disabled:opacity-50";

/** Vendas começadas e não registradas: Continuar, Arquivar (ou tirar do Arquivo) e Excluir (com Desfazer). */
export function VendasNaoConcluidas({ itens, arquivadas = false, semOrdem = false }: { itens: RascunhoVenda[]; arquivadas?: boolean; semOrdem?: boolean }) {
  const o = useOrdenacao(itens, ORDEM, "quando");
  const [pendente, iniciar] = useTransition();

  function arquivar(r: RascunhoVenda, sim: boolean) {
    iniciar(async () => {
      const x = await arquivarVendaNaoConcluida(r.id, sim);
      if ("erro" in x) return void toast.error(x.erro);
      toast(sim ? "Foi para o Arquivo." : "Saiu do Arquivo: está em Vendas › Não concluídas.", {
        duration: 10_000,
        action: { label: "Desfazer", onClick: () => void arquivarVendaNaoConcluida(r.id, !sim) },
      });
    });
  }

  function excluir(r: RascunhoVenda) {
    iniciar(async () => {
      const x = await excluirVendaNaoConcluida(r.id);
      if ("erro" in x) return void toast.error(x.erro);
      toast("Venda não concluída excluída.", {
        duration: 10_000,
        action: {
          label: "Desfazer",
          onClick: () => toast.promise(desfazerExclusaoRascunho(x.exclusao), { loading: "Desfazendo…", success: "Voltou.", error: (e: Error) => e.message }),
        },
      });
    });
  }

  if (!itens.length) return null;
  return (
    <div className="space-y-2">
      {!semOrdem && itens.length > 1 && (
        <div className="flex justify-end">
          <ControleOrdem opcoes={ORDEM} id={o.id} dir={o.dir} escolher={o.escolher} setDir={o.setDir} />
        </div>
      )}
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-card">
        {o.ordenados.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">
                {r.resumo.cliente ?? "Sem cliente"} · <span className="tabular-nums">{formatBRL(r.resumo.total_cents ?? 0)}</span>
              </div>
              <div className="truncate text-[11px] text-muted">
                {r.resumo.itens ? `${r.resumo.itens} item(ns): ${(r.resumo.produtos ?? []).join(", ")}` : "Sem produtos ainda"} · mexida em{" "}
                {formatDataHora(r.updated_at)}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Link href={`/vendas/nova?rascunho=${r.id}`} className={`${botao} border-accent/50 text-accent`}>
                <Play size={13} /> Continuar
              </Link>
              <button type="button" disabled={pendente} onClick={() => arquivar(r, !arquivadas)} className={botao}>
                {arquivadas ? <ArchiveRestore size={13} /> : <Archive size={13} />} {arquivadas ? "Desarquivar" : "Arquivar"}
              </button>
              <button type="button" disabled={pendente} onClick={() => excluir(r)} className={`${botao} text-red-300`}>
                <Trash2 size={13} /> Excluir
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
