"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ArchiveRestore } from "lucide-react";
import { toast } from "sonner";
import { ThOrdem, useOrdenacao, type OpcaoOrdem } from "@/components/ui/ordenacao";
import { cn } from "@/lib/cn";
import { formatDataHora } from "@/lib/datas";
import { arquivar } from "../acoes";
import { ROTULO_ARQUIVADO, type ItemArquivado, type TipoArquivado } from "../tipos";

const ORDEM: OpcaoOrdem<ItemArquivado>[] = [
  { id: "nome", rotulo: "Nome", valor: (i) => i.nome.toLocaleLowerCase("pt-BR") },
  { id: "tipo", rotulo: "O que é", valor: (i) => ROTULO_ARQUIVADO[i.tipo] },
  { id: "detalhe", rotulo: "Detalhe", valor: (i) => i.detalhe ?? "" },
  { id: "em", rotulo: "Arquivado em", valor: (i) => i.em ?? "", padrao: "desc" },
];

/** Tudo que foi arquivado nos módulos, com "Desarquivar" (volta para as listas e escolhas). */
export function ListaArquivo({ itens }: { itens: ItemArquivado[] }) {
  const [filtro, setFiltro] = useState<TipoArquivado | "todos">("todos");
  const [busca, setBusca] = useState("");
  const [pendente, iniciar] = useTransition();
  const tipos = useMemo(() => [...new Set(itens.map((i) => i.tipo))], [itens]);
  const visiveis = useMemo(() => {
    const b = busca.trim().toLocaleLowerCase("pt-BR");
    return itens.filter((i) => (filtro === "todos" || i.tipo === filtro) && (!b || `${i.nome} ${i.detalhe ?? ""}`.toLocaleLowerCase("pt-BR").includes(b)));
  }, [itens, filtro, busca]);
  const o = useOrdenacao(visiveis, ORDEM, "em");

  function desarquivar(i: ItemArquivado) {
    iniciar(async () => {
      const r = await arquivar(i.tipo, i.id, false);
      if ("erro" in r) return void toast.error(r.erro);
      toast(`${i.nome} saiu do Arquivo.`, {
        duration: 10_000,
        action: { label: "Desfazer", onClick: () => void arquivar(i.tipo, i.id, true) },
      });
    });
  }

  if (!itens.length) return <p className="rounded-xl border border-line bg-card p-4 text-sm text-muted">Nada arquivado ainda.</p>;

  return (
    <div className="space-y-3">
      <div data-sem-rascunho className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar no Arquivo…"
          className="min-w-48 flex-1 rounded-lg border border-line bg-card px-3 py-2 text-sm outline-none focus:border-accent"
        />
        <div className="flex flex-wrap gap-1">
          {(["todos", ...tipos] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFiltro(t)}
              className={cn("rounded-full border px-3 py-1 text-xs", filtro === t ? "border-accent bg-accent/10 text-fg" : "border-line text-muted hover:bg-hover")}
            >
              {t === "todos" ? `Tudo (${itens.length})` : `${ROTULO_ARQUIVADO[t]} (${itens.filter((i) => i.tipo === t).length})`}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line bg-card">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left">
            <tr>
              <ThOrdem rotulo="Nome" col="nome" id={o.id} dir={o.dir} alternar={o.alternar} className="px-3 py-2" />
              <ThOrdem rotulo="O que é" col="tipo" id={o.id} dir={o.dir} alternar={o.alternar} className="px-3 py-2" />
              <ThOrdem rotulo="Detalhe" col="detalhe" id={o.id} dir={o.dir} alternar={o.alternar} className="hidden px-3 py-2 sm:table-cell" />
              <ThOrdem rotulo="Arquivado em" col="em" id={o.id} dir={o.dir} alternar={o.alternar} className="hidden px-3 py-2 md:table-cell" />
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {o.ordenados.map((i) => (
              <tr key={`${i.tipo}:${i.id}`}>
                <td className="px-3 py-2 font-medium">
                  {i.href ? (
                    <Link href={i.href} className="hover:text-accent">
                      {i.nome}
                    </Link>
                  ) : (
                    i.nome
                  )}
                </td>
                <td className="px-3 py-2 text-muted">{ROTULO_ARQUIVADO[i.tipo]}</td>
                <td className="hidden px-3 py-2 text-muted sm:table-cell">{i.detalhe ?? "—"}</td>
                <td className="hidden px-3 py-2 text-muted tabular-nums md:table-cell">{i.em ? formatDataHora(i.em) : "—"}</td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => desarquivar(i)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs hover:bg-hover disabled:opacity-50"
                  >
                    <ArchiveRestore size={13} /> Desarquivar
                  </button>
                </td>
              </tr>
            ))}
            {!o.ordenados.length && (
              <tr>
                <td colSpan={5} className="px-3 py-4 text-center text-sm text-muted">
                  Nada com esse filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Botão "Arquivar" / "Desarquivar" para usar nas telas de cada módulo. */
export function BotaoArquivar({
  tipo,
  id,
  nome,
  arquivado,
  className,
}: {
  tipo: TipoArquivado;
  id: string;
  nome: string;
  arquivado: boolean;
  className?: string;
}) {
  const [pendente, iniciar] = useTransition();
  return (
    <button
      type="button"
      disabled={pendente}
      onClick={() =>
        iniciar(async () => {
          const r = await arquivar(tipo, id, !arquivado);
          if ("erro" in r) return void toast.error(r.erro);
          toast(arquivado ? `${nome} saiu do Arquivo.` : `${nome} foi para o Arquivo (sai das listas; nada é apagado).`, {
            duration: 10_000,
            action: { label: "Desfazer", onClick: () => void arquivar(tipo, id, arquivado) },
          });
        })
      }
      className={cn("inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm hover:bg-hover disabled:opacity-50", className)}
    >
      <ArchiveRestore size={14} /> {arquivado ? "Desarquivar" : "Arquivar"}
    </button>
  );
}
