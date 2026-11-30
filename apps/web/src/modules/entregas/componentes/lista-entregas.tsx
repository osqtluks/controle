"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { formatBRL, formatLucro, lucroEntrega } from "@ct/core";
import { ThOrdem, useOrdenacao, type OpcaoOrdem } from "@/components/ui/ordenacao";
import { cn } from "@/lib/cn";
import { formatDataHora } from "@/lib/datas";
import { desfazerEntrega, quitarEntrega } from "../acoes";
import { ROTULO_MODO, situacaoPagamento, type Entrega } from "../tipos";
import { Estrelas } from "./confirmar-entrega";

const lucro = (e: Entrega) => (e.modo === "entrega" && e.status === "feita" ? lucroEntrega(e.venda.frete_cents, e.custo_entregador_cents) : null);
const ORDEM_SIT = { haver: 0, pago: 1, sem_custo: 2 } as const;

const ORDEM: OpcaoOrdem<Entrega>[] = [
  { id: "data", rotulo: "Venda", valor: (e) => e.venda.data, padrao: "desc" },
  { id: "cliente", rotulo: "Cliente", valor: (e) => e.venda.cliente?.nome },
  { id: "modo", rotulo: "Tipo", valor: (e) => e.modo },
  { id: "entregador", rotulo: "Entregador", valor: (e) => e.entregador?.nome },
  { id: "feita", rotulo: "Feita em", valor: (e) => e.feita_em, padrao: "desc" },
  { id: "nota", rotulo: "Nota", valor: (e) => e.nota, padrao: "desc" },
  { id: "frete", rotulo: "Frete", valor: (e) => e.venda.frete_cents, padrao: "desc" },
  { id: "custo", rotulo: "Entregador", valor: (e) => e.custo_entregador_cents, padrao: "desc" },
  { id: "lucro", rotulo: "Lucro", valor: lucro, padrao: "desc" },
  { id: "pagto", rotulo: "Pagamento", valor: (e) => { const s = situacaoPagamento(e); return s ? ORDEM_SIT[s] : null; } },
];

function Acoes({ e }: { e: Entrega }) {
  const [pendente, iniciar] = useTransition();
  const s = situacaoPagamento(e);
  return (
    <div className="flex justify-end gap-1">
      {s === "haver" && e.conta_id && e.conta && (
        <button
          type="button"
          disabled={pendente}
          onClick={() =>
            iniciar(async () => {
              const r = await quitarEntrega(e.conta_id!, e.conta!.restante_cents, "pix");
              if ("erro" in r) toast.error(r.erro);
              else toast.success(`Quitado: ${formatBRL(e.conta!.restante_cents)} para ${e.entregador?.nome ?? "o entregador"}.`);
            })
          }
          className="rounded-md bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30"
        >
          QUITEI
        </button>
      )}
      <button
        type="button"
        disabled={pendente}
        title="Volta para pendente (estorna o que foi pago nessa entrega)"
        onClick={() =>
          iniciar(async () => {
            const r = await desfazerEntrega(e.id);
            if ("erro" in r) toast.error(r.erro);
            else toast("Confirmação desfeita: voltou para pendente.");
          })
        }
        className="rounded-md border border-line px-2 py-1 text-[11px] text-muted hover:text-fg"
      >
        Desfazer
      </button>
    </div>
  );
}

export function ListaEntregas({ entregas }: { entregas: Entrega[] }) {
  const [filtro, setFiltro] = useState<"todas" | "haver" | "entrega" | "retirada">("todas");
  const visiveis = useMemo(
    () =>
      entregas.filter((e) =>
        filtro === "todas" ? true : filtro === "haver" ? situacaoPagamento(e) === "haver" : e.modo === filtro,
      ),
    [entregas, filtro],
  );
  const ord = useOrdenacao(visiveis, ORDEM, "feita");
  const chip = (a: boolean) => cn("rounded-md px-3 py-1.5 text-sm", a ? "bg-hover font-medium text-fg" : "text-muted");

  return (
    <div className="space-y-3">
      <div className="flex w-fit flex-wrap gap-1 rounded-lg border border-line bg-card p-1">
        {(
          [
            ["todas", "Todas"],
            ["haver", "Em haver"],
            ["entrega", "Entregas"],
            ["retirada", "Retiradas"],
          ] as const
        ).map(([id, r]) => (
          <button key={id} type="button" onClick={() => setFiltro(id)} className={chip(filtro === id)}>
            {r}
          </button>
        ))}
      </div>
      {ord.ordenados.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">Nada por aqui.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-b border-line text-left">
              <tr>
                {ORDEM.map((o) => (
                  <ThOrdem key={o.id} rotulo={o.rotulo} col={o.id} {...ord} className="px-3 py-2" />
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {ord.ordenados.map((e) => {
                const s = situacaoPagamento(e);
                const l = lucro(e);
                return (
                  <tr key={e.id} className="border-b border-line/60 align-top last:border-0 hover:bg-hover/50">
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <Link href={`/vendas/${e.venda_id}`} className="text-accent hover:underline">
                        #{e.venda.numero}
                      </Link>
                      <div className="text-[11px] text-muted">{formatDataHora(e.venda.data)}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      {e.venda.cliente ? (
                        <Link href={`/pessoas/${e.venda.cliente.id}`} className="hover:underline">
                          {e.venda.cliente.nome}
                        </Link>
                      ) : (
                        <span className="text-faint">—</span>
                      )}
                      {e.detalhes && <div className="max-w-56 truncate text-[11px] text-muted" title={e.detalhes}>{e.detalhes}</div>}
                    </td>
                    <td className="px-3 py-2.5">{ROTULO_MODO[e.modo]}</td>
                    <td className="px-3 py-2.5">{e.entregador?.nome ?? <span className="text-faint">—</span>}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{e.feita_em ? formatDataHora(e.feita_em) : "—"}</td>
                    <td className="px-3 py-2.5">{e.nota ? <Estrelas valor={e.nota} tam={13} /> : <span className="text-faint">—</span>}</td>
                    <td className="px-3 py-2.5 tabular-nums">{e.modo === "entrega" ? formatBRL(e.venda.frete_cents) : "—"}</td>
                    <td className="px-3 py-2.5 tabular-nums">{e.modo === "entrega" ? formatBRL(e.custo_entregador_cents) : "—"}</td>
                    <td className={cn("px-3 py-2.5 tabular-nums", l !== null && (l < 0 ? "text-red-400" : "text-emerald-400"))}>
                      {l !== null ? formatLucro(l) : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      {s === "haver" && (
                        <span className="whitespace-nowrap rounded-full bg-orange-500/15 px-2 py-0.5 text-[11px] font-bold text-orange-300">
                          EM HAVER {formatBRL(e.conta?.restante_cents ?? 0)}
                        </span>
                      )}
                      {s === "pago" && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">PAGO</span>}
                      {s === "sem_custo" && <span className="text-[11px] text-faint">sem custo</span>}
                    </td>
                    <td className="px-3 py-2.5">
                      <Acoes e={e} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
