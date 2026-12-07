"use client";

import Link from "next/link";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { formatBRL, type InfoSituacao } from "@ct/core";
import { cn } from "@/lib/cn";
import { formatData } from "@/lib/datas";
import type { Conta } from "../tipos";
import { SeloSituacao } from "./lista-contas";

export interface ParcelaAtencao {
  id: string;
  numero: number;
  valor_cents: number;
  restante_cents: number;
  vencimento_atual: string | null;
  dias_remarcados: number;
  info: InfoSituacao;
}

/**
 * Lista do Painel (atrasadas / vencem logo). Conta com mais de uma parcela ganha um "+" que abre,
 * ali mesmo, a tabelinha das parcelas: quais estão atrasadas, quais estão em dia e quais já foram pagas.
 */
export function ListaAtencao({ xs, parcelas }: { xs: (Conta & { info: InfoSituacao })[]; parcelas: Record<string, ParcelaAtencao[]> }) {
  const [abertas, setAbertas] = useState<Set<string>>(() => new Set());
  const alternar = (id: string) =>
    setAbertas((a) => {
      const n = new Set(a);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <ul className="divide-y divide-line/60">
      {xs.map((c) => {
        const ps = parcelas[c.id] ?? [];
        const expande = ps.length > 1;
        const aberta = abertas.has(c.id);
        const atrasadas = ps.filter((p) => p.info.situacao === "atrasada").length;
        return (
          <li key={c.id} className="py-2">
            <div className="flex items-start gap-2">
              {expande ? (
                <button
                  type="button"
                  onClick={() => alternar(c.id)}
                  aria-expanded={aberta}
                  aria-label={aberta ? "Esconder parcelas" : "Ver parcelas"}
                  className="grid size-6 shrink-0 place-items-center rounded-md border border-line text-muted hover:bg-hover hover:text-fg"
                >
                  {aberta ? <Minus size={13} /> : <Plus size={13} />}
                </button>
              ) : (
                <span className="size-6 shrink-0" />
              )}
              <Link href={`/contas/${c.id}`} className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-3 gap-y-1 hover:opacity-80">
                <div className="min-w-0 flex-1 basis-44">
                  <div className="break-words text-sm font-medium">
                    {c.pessoa?.nome ?? "—"} <span className="font-normal text-muted">· {c.descricao}</span>
                  </div>
                  <div className={c.tipo === "receber" ? "text-xs text-emerald-400/80" : "text-xs text-sky-300/80"}>
                    {c.tipo === "receber" ? "me deve" : "eu devo"}
                    {expande && (
                      <span className="text-muted">
                        {" "}
                        · {ps.length} parcelas{atrasadas > 0 ? `, ${atrasadas} atrasada${atrasadas > 1 ? "s" : ""}` : ""}
                      </span>
                    )}
                    {c.dias_remarcados > 0 && <span className="text-violet-300"> · remarcada +{c.dias_remarcados} dias</span>}
                  </div>
                </div>
                <div className="ml-auto flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-right">
                  <div className="text-sm font-semibold tabular-nums">{formatBRL(c.restante_cents)}</div>
                  <SeloSituacao info={c.info} />
                </div>
              </Link>
            </div>
            {expande && aberta && (
              <div className="mt-2 overflow-x-auto rounded-lg border border-line/60 bg-black/20">
                <table className="w-full text-xs">
                  <thead className="text-left text-xs uppercase tracking-wide text-faint">
                    <tr>
                      <th className="px-2 py-1.5">Nº</th>
                      <th className="px-2 py-1.5">Valor</th>
                      <th className="px-2 py-1.5">Falta</th>
                      <th className="px-2 py-1.5">Vence</th>
                      <th className="px-2 py-1.5">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/40">
                    {ps.map((p) => (
                      <tr key={p.id} className={cn(p.info.situacao === "atrasada" && "bg-red-500/[0.07]")}>
                        <td className="px-2 py-1.5 text-muted">{p.numero}ª</td>
                        <td className="px-2 py-1.5 tabular-nums">{formatBRL(p.valor_cents)}</td>
                        <td className="px-2 py-1.5 font-semibold tabular-nums">{p.restante_cents > 0 ? formatBRL(p.restante_cents) : "—"}</td>
                        <td className="px-2 py-1.5 tabular-nums">
                          {p.vencimento_atual ? formatData(p.vencimento_atual) : "sem data"}
                          {p.dias_remarcados > 0 && <span className="text-violet-300"> +{p.dias_remarcados}d</span>}
                        </td>
                        <td className="px-2 py-1.5">
                          <SeloSituacao info={p.info} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
