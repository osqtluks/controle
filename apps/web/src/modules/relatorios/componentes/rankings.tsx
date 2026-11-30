"use client";

import { useState } from "react";
import Link from "next/link";
import { formatBps, formatBRL, formatGrams, formatLucro, type LinhaCliente, type LinhaProduto } from "@ct/core";
import { ThOrdem, useOrdenacao, type OpcaoOrdem } from "@/components/ui/ordenacao";
import { cn } from "@/lib/cn";
import { formatData } from "@/lib/datas";

type Cli = LinhaCliente & { nome: string };
export interface LinhaFornecedor {
  id: string | null;
  nome: string;
  dg: number;
  custoCents: number;
  compras: number;
  ultima: string;
}

const O_PROD: OpcaoOrdem<LinhaProduto>[] = [
  { id: "nome", rotulo: "Produto", valor: (x) => x.nome },
  { id: "fat", rotulo: "Faturou", valor: (x) => x.faturamentoCents, padrao: "desc" },
  { id: "lucro", rotulo: "Lucro", valor: (x) => x.lucroCents, padrao: "desc" },
  { id: "margem", rotulo: "Margem", valor: (x) => x.margemBps, padrao: "desc" },
  { id: "dg", rotulo: "Gramas", valor: (x) => x.dg, padrao: "desc" },
  { id: "vendas", rotulo: "Vendas", valor: (x) => x.vendas, padrao: "desc" },
];
const O_CLI: OpcaoOrdem<Cli>[] = [
  { id: "nome", rotulo: "Cliente", valor: (x) => x.nome },
  { id: "fat", rotulo: "Gastou", valor: (x) => x.faturamentoCents, padrao: "desc" },
  { id: "lucro", rotulo: "Lucro", valor: (x) => x.lucroCents, padrao: "desc" },
  { id: "dg", rotulo: "Gramas", valor: (x) => x.dg, padrao: "desc" },
  { id: "compras", rotulo: "Compras", valor: (x) => x.compras, padrao: "desc" },
  { id: "ultima", rotulo: "Última", valor: (x) => x.ultima, padrao: "desc" },
];
const O_FORN: OpcaoOrdem<LinhaFornecedor>[] = [
  { id: "nome", rotulo: "Fornecedor", valor: (x) => x.nome },
  { id: "custo", rotulo: "Paguei", valor: (x) => x.custoCents, padrao: "desc" },
  { id: "dg", rotulo: "Gramas", valor: (x) => x.dg, padrao: "desc" },
  { id: "compras", rotulo: "Entradas", valor: (x) => x.compras, padrao: "desc" },
  { id: "ultima", rotulo: "Última", valor: (x) => x.ultima, padrao: "desc" },
];

const td = "px-3 py-2 tabular-nums";
const Medalha = ({ i }: { i: number }) => <span className="mr-1.5 inline-block w-5 text-faint">{i < 3 ? ["🥇", "🥈", "🥉"][i] : `${i + 1}º`}</span>;

function Tabela({ cab, linhas }: { cab: React.ReactNode; linhas: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="border-b border-line text-left">{cab}</thead>
        <tbody className="divide-y divide-line/60">{linhas}</tbody>
      </table>
    </div>
  );
}

export function Rankings({ produtos, clientes, fornecedores }: { produtos: LinhaProduto[]; clientes: Cli[]; fornecedores: LinhaFornecedor[] }) {
  const [aba, setAba] = useState<"produtos" | "clientes" | "fornecedores">("produtos");
  const op = useOrdenacao(produtos, O_PROD, "fat");
  const oc = useOrdenacao(clientes, O_CLI, "fat");
  const of = useOrdenacao(fornecedores, O_FORN, "custo");

  return (
    <section className="rounded-xl border border-line bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium">Rankings do período</h2>
        <div className="flex gap-1 rounded-lg border border-line bg-bg p-1 text-sm">
          {(
            [
              ["produtos", `Produtos (${produtos.length})`],
              ["clientes", `Clientes (${clientes.length})`],
              ["fornecedores", `Fornecedores (${fornecedores.length})`],
            ] as const
          ).map(([id, r]) => (
            <button key={id} type="button" onClick={() => setAba(id)} className={cn("rounded-md px-2.5 py-1", aba === id ? "bg-hover font-medium" : "text-muted")}>
              {r}
            </button>
          ))}
        </div>
      </div>

      {aba === "produtos" &&
        (produtos.length ? (
          <Tabela
            cab={<tr>{O_PROD.map((o) => <ThOrdem key={o.id} rotulo={o.rotulo} col={o.id} {...op} className="px-3 py-2" />)}</tr>}
            linhas={op.ordenados.map((x, i) => (
              <tr key={x.produtoId} className="hover:bg-hover/50">
                <td className="px-3 py-2">
                  <Medalha i={i} />
                  <Link href={`/produtos/${x.produtoId}`} className="hover:underline">{x.nome}</Link>
                </td>
                <td className={td}>{formatBRL(x.faturamentoCents)}</td>
                <td className={cn(td, x.lucroCents < 0 ? "text-red-400" : "text-emerald-400")}>{formatLucro(x.lucroCents)}</td>
                <td className={td}>{x.margemBps !== null ? formatBps(x.margemBps) : "—"}</td>
                <td className={td}>{formatGrams(x.dg)}</td>
                <td className={td}>{x.vendas}</td>
              </tr>
            ))}
          />
        ) : (
          <p className="text-sm text-muted">Nenhuma venda no período.</p>
        ))}

      {aba === "clientes" &&
        (clientes.length ? (
          <Tabela
            cab={<tr>{O_CLI.map((o) => <ThOrdem key={o.id} rotulo={o.rotulo} col={o.id} {...oc} className="px-3 py-2" />)}</tr>}
            linhas={oc.ordenados.map((x, i) => (
              <tr key={x.clienteId} className="hover:bg-hover/50">
                <td className="px-3 py-2">
                  <Medalha i={i} />
                  <Link href={`/pessoas/${x.clienteId}`} className="hover:underline">{x.nome}</Link>
                </td>
                <td className={td}>{formatBRL(x.faturamentoCents)}</td>
                <td className={cn(td, x.lucroCents < 0 ? "text-red-400" : "text-emerald-400")}>{formatLucro(x.lucroCents)}</td>
                <td className={td}>{formatGrams(x.dg)}</td>
                <td className={td}>{x.compras}</td>
                <td className={td}>{formatData(x.ultima)}</td>
              </tr>
            ))}
          />
        ) : (
          <p className="text-sm text-muted">Nenhuma venda com cliente no período.</p>
        ))}

      {aba === "fornecedores" &&
        (fornecedores.length ? (
          <Tabela
            cab={<tr>{O_FORN.map((o) => <ThOrdem key={o.id} rotulo={o.rotulo} col={o.id} {...of} className="px-3 py-2" />)}</tr>}
            linhas={of.ordenados.map((x, i) => (
              <tr key={x.id ?? "_"} className="hover:bg-hover/50">
                <td className="px-3 py-2">
                  <Medalha i={i} />
                  {x.id ? <Link href={`/pessoas/${x.id}`} className="hover:underline">{x.nome}</Link> : <span className="text-muted">{x.nome}</span>}
                </td>
                <td className={td}>{formatBRL(x.custoCents)}</td>
                <td className={td}>{formatGrams(x.dg)}</td>
                <td className={td}>{x.compras}</td>
                <td className={td}>{formatData(x.ultima)}</td>
              </tr>
            ))}
          />
        ) : (
          <p className="text-sm text-muted">Nenhuma entrada de estoque no período.</p>
        ))}
    </section>
  );
}
