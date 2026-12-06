"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { formatBRL } from "@ct/core";
import { ThOrdem, useOrdenacao, type OpcaoOrdem } from "@/components/ui/ordenacao";
import { cn } from "@/lib/cn";
import { formatData, hojeISO } from "@/lib/datas";
import { estornarLancamento } from "../acoes";
import type { Carteira, Categoria, LancamentoLinha } from "../tipos";
import { FormLancamento } from "./form-lancamento";

/** "De onde veio": extrato (e a conta que abateu), correção de outro lançamento, ou digitado à mão. */
function Origem({ l, porId }: { l: LancamentoLinha; porId: Map<string, LancamentoLinha> }) {
  const o = l.origem;
  if (!o || o.tipo === "manual") return <div className="mt-0.5 text-xs text-faint">✍️ Lançado à mão</div>;
  if (o.tipo === "correcao") {
    const antigo = porId.get(o.corrigeId);
    return (
      <div className="mt-0.5 text-xs text-muted">
        ✏️ Correção{antigo ? ` do lançamento de ${formatData(antigo.data)} (${formatBRL(antigo.valor_cents)})` : ""}
      </div>
    );
  }
  return (
    <div className="mt-0.5 flex flex-wrap gap-x-1.5 text-xs text-muted">
      <span>🏦 Extrato do banco ({formatData(o.data)})</span>
      {o.conta && (
        <Link href={`/contas/${o.conta.id}`} className="text-accent hover:underline">
          → {o.conta.tipo === "receber" ? "recebeu" : "pagou"} a conta #{o.conta.numero}
          {o.conta.pessoa ? ` de ${o.conta.pessoa}` : ""}
          {o.conta.vendaId ? " (de uma venda)" : ""}
        </Link>
      )}
    </div>
  );
}

export function ListaLancamentos({
  lancamentos,
  carteiras,
  categorias,
}: {
  lancamentos: LancamentoLinha[];
  carteiras: Carteira[];
  categorias: Categoria[];
}) {
  const cart = useMemo(() => new Map(carteiras.map((c) => [c.id, c])), [carteiras]);
  const cat = useMemo(() => new Map(categorias.map((c) => [c.id, c])), [categorias]);
  const porId = useMemo(() => new Map(lancamentos.map((l) => [l.id, l])), [lancamentos]);
  const [tipo, setTipo] = useState<"" | "entrada" | "saida" | "transferencia" | "estornados">("");
  const [carteira, setCarteira] = useState("");
  const [busca, setBusca] = useState("");
  const [, iniciar] = useTransition();
  const [corrigindo, setCorrigindo] = useState<LancamentoLinha | null>(null);

  const nomeCat = (l: LancamentoLinha) => (l.categoria_id ? `${cat.get(l.categoria_id)?.emoji ?? ""} ${cat.get(l.categoria_id)?.nome ?? ""}` : "");
  const ORDEM: OpcaoOrdem<LancamentoLinha>[] = useMemo(
    () => [
      { id: "data", rotulo: "Data", valor: (l) => l.data + l.created_at, padrao: "desc" },
      { id: "descricao", rotulo: "Descrição", valor: (l) => l.descricao },
      { id: "categoria", rotulo: "Categoria", valor: (l) => (l.categoria_id ? cat.get(l.categoria_id)?.nome : null) },
      { id: "carteira", rotulo: "Carteira", valor: (l) => cart.get(l.carteira_id)?.nome },
      { id: "valor", rotulo: "Valor", valor: (l) => (l.tipo === "saida" ? -l.valor_cents : l.valor_cents), padrao: "desc" },
    ],
    [cat, cart],
  );

  const visiveis = useMemo(() => {
    const b = busca.trim().toLocaleLowerCase("pt-BR");
    return lancamentos.filter((l) => {
      if (tipo === "estornados") {
        if (!l.estornado_em) return false;
      } else {
        if (l.estornado_em) return false;
        if (tipo && l.tipo !== tipo) return false;
      }
      if (carteira && l.carteira_id !== carteira && l.destino_id !== carteira) return false;
      if (b && !`${l.descricao ?? ""} ${l.categoria_id ? cat.get(l.categoria_id)?.nome : ""}`.toLocaleLowerCase("pt-BR").includes(b)) return false;
      return true;
    });
  }, [lancamentos, tipo, carteira, busca, cat]);
  const ord = useOrdenacao(visiveis, ORDEM, "data");
  const [limite, setLimite] = useState(60);

  function estornar(l: LancamentoLinha, sim: boolean) {
    iniciar(async () => {
      const r = await estornarLancamento(l.id, sim);
      if ("erro" in r) return void toast.error(r.erro);
      if (sim)
        toast("Lançamento estornado (não conta mais no saldo).", {
          action: { label: "Desfazer", onClick: () => estornarLancamento(l.id, false).then((x) => "erro" in x && toast.error(x.erro)) },
        });
      else toast.success("Lançamento reativado.");
    });
  }

  const chip = (a: boolean) => cn("rounded-md px-2.5 py-1 text-xs", a ? "bg-hover font-medium text-fg" : "text-muted");

  return (
    <section className="rounded-xl border border-line bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-medium">Lançamentos</h2>
        <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-bg p-1">
          {(
            [
              ["", "Todos"],
              ["saida", "Gastos"],
              ["entrada", "Entradas"],
              ["transferencia", "Transferências"],
              ["estornados", "Estornados"],
            ] as const
          ).map(([id, r]) => (
            <button key={id} type="button" onClick={() => setTipo(id)} className={chip(tipo === id)}>
              {r}
            </button>
          ))}
        </div>
        <select value={carteira} onChange={(e) => setCarteira(e.target.value)} className="rounded-lg border border-line bg-bg px-2 py-1.5 text-xs">
          <option value="">Todas as carteiras</option>
          {carteiras.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar…"
          className="w-36 rounded-lg border border-line bg-bg px-2 py-1.5 text-xs outline-none focus:border-accent"
        />
      </div>
      {ord.ordenados.length === 0 ? (
        <p className="text-sm text-muted">Nada lançado ainda.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead className="border-b border-line text-left">
              <tr>
                {ORDEM.map((o) => (
                  <ThOrdem key={o.id} rotulo={o.rotulo} col={o.id} {...ord} className="px-2 py-2" />
                ))}
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {ord.ordenados.slice(0, limite).map((l) => (
                <tr key={l.id} className={cn("hover:bg-hover/50", l.estornado_em && "opacity-50")}>
                  <td className="whitespace-nowrap px-2 py-2 tabular-nums text-muted">{formatData(l.data)}</td>
                  <td className="px-2 py-2">
                    <div className={cn(l.estornado_em && "line-through")}>
                      {l.descricao ?? <span className="text-faint">{l.tipo === "transferencia" ? "Transferência" : "—"}</span>}
                    </div>
                    <Origem l={l} porId={porId} />
                  </td>
                  <td className="px-2 py-2 text-xs">{nomeCat(l) || <span className="text-faint">—</span>}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-xs text-muted">
                    {cart.get(l.carteira_id)?.nome}
                    {l.destino_id && ` → ${cart.get(l.destino_id)?.nome}`}
                  </td>
                  <td
                    className={cn(
                      "whitespace-nowrap px-2 py-2 text-right font-medium tabular-nums",
                      l.tipo === "entrada" ? "text-emerald-300" : l.tipo === "saida" ? "text-red-300" : "text-sky-300",
                    )}
                  >
                    {l.tipo === "entrada" ? "+" : l.tipo === "saida" ? "−" : "⇄ "}
                    {formatBRL(l.valor_cents)}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right">
                    {!l.estornado_em && (
                      <button
                        type="button"
                        onClick={() => setCorrigindo(l)}
                        className="mr-1 rounded-md border border-line px-2 py-0.5 text-xs text-muted hover:text-fg"
                      >
                        Corrigir
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => estornar(l, !l.estornado_em)}
                      className="rounded-md border border-line px-2 py-0.5 text-xs text-muted hover:text-fg"
                    >
                      {l.estornado_em ? "Reativar" : "Estornar"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {corrigindo && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={() => setCorrigindo(null)}>
          <div className="max-h-[90vh] w-full max-w-md space-y-2 overflow-y-auto rounded-xl border border-line bg-panel p-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-semibold">Corrigir lançamento</h2>
            <p className="text-xs text-faint">O antigo fica estornado (riscado, fora do saldo) e o certo entra no lugar.</p>
            <FormLancamento key={corrigindo.id} carteiras={carteiras} categorias={categorias} hoje={hojeISO()} corrigindo={corrigindo} aoTerminar={() => setCorrigindo(null)} />
          </div>
        </div>
      )}
      {ord.ordenados.length > limite && (
        <button type="button" onClick={() => setLimite((x) => x + 100)} className="mt-2 text-xs text-accent hover:underline">
          Ver mais ({ord.ordenados.length - limite})
        </button>
      )}
    </section>
  );
}
