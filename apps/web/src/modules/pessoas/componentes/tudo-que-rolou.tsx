"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { formatBRL } from "@ct/core";
import { Campo, Erro, Input, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { formatData, formatDataHora } from "@/lib/datas";
import { criarAnotacao, excluirAnotacao, recriarAnotacao } from "../acoes";
import type { CategoriaEvento, EventoPessoa } from "../linha-do-tempo";

const ANOTACOES: [string, string][] = [
  ["presente", "🎁 Me deu algo"],
  ["favor", "🤝 Me ajudou"],
  ["contato", "💬 Conversa"],
  ["problema", "⚠️ Problema"],
  ["anotacao", "📝 Anotação"],
];

const CATS: { id: CategoriaEvento | "tudo"; rotulo: string }[] = [
  { id: "tudo", rotulo: "Tudo" },
  { id: "venda", rotulo: "Vendas" },
  { id: "entrega", rotulo: "Entregas" },
  { id: "dinheiro", rotulo: "Dinheiro" },
  { id: "estoque", rotulo: "Estoque" },
  { id: "indicacao", rotulo: "Indicações" },
  { id: "anotacao", rotulo: "Anotações" },
  { id: "lembrete", rotulo: "Lembretes" },
  { id: "cadastro", rotulo: "Cadastro" },
];

function agoraLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function NovaAnotacao({ pessoaId, fechar }: { pessoaId: string; fechar: () => void }) {
  const [tipo, setTipo] = useState("presente");
  const [texto, setTexto] = useState("");
  const [quando, setQuando] = useState(agoraLocal);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  return (
    <div className="mb-3 space-y-2 rounded-lg border border-accent/40 p-3">
      <div className="flex flex-wrap gap-1">
        {ANOTACOES.map(([id, r]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTipo(id)}
            className={cn("rounded-md border px-2 py-1 text-xs", tipo === id ? "border-accent/60 bg-accent/15 text-accent" : "border-line text-muted")}
          >
            {r}
          </button>
        ))}
      </div>
      <Textarea
        rows={2}
        maxLength={1000}
        value={texto}
        autoFocus
        onChange={(e) => setTexto(e.target.value)}
        placeholder={tipo === "presente" ? "ex.: uma caixa de bombom" : tipo === "favor" ? "ex.: buscou a encomenda pra mim" : "O que rolou?"}
      />
      <div className="flex flex-wrap items-end gap-2">
        <Campo rotulo="Quando">
          <Input type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} className="py-1.5" />
        </Campo>
        <button
          type="button"
          disabled={pendente}
          onClick={() =>
            iniciar(async () => {
              const r = await criarAnotacao(pessoaId, tipo, texto, new Date(quando).toISOString());
              if ("erro" in r) return setErro(r.erro);
              toast.success("Registrado.");
              fechar();
            })
          }
          className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-black disabled:opacity-50"
        >
          Registrar
        </button>
        <button type="button" onClick={fechar} className="rounded-lg border border-line px-3 py-2 text-sm">
          Cancelar
        </button>
      </div>
      <Erro>{erro}</Erro>
    </div>
  );
}

/** "Tudo que rolou": linha do tempo de tudo entre você e a pessoa, com filtro, ordem e anotações. */
export function TudoQueRolou({ pessoaId, eventos }: { pessoaId: string; eventos: EventoPessoa[] }) {
  const [cat, setCat] = useState<CategoriaEvento | "tudo">("tudo");
  const [recentes, setRecentes] = useState(true);
  const [limite, setLimite] = useState(40);
  const [anotando, setAnotando] = useState(false);
  const [, iniciar] = useTransition();

  const contagem = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of eventos) m.set(e.cat, (m.get(e.cat) ?? 0) + 1);
    return m;
  }, [eventos]);
  const visiveis = useMemo(() => {
    const xs = cat === "tudo" ? eventos : eventos.filter((e) => e.cat === cat);
    return recentes ? xs : [...xs].reverse();
  }, [eventos, cat, recentes]);
  const entrou = eventos.reduce((s, e) => s + (!e.anulado && e.valor?.sentido === "entra" ? e.valor.cents : 0), 0);
  const saiu = eventos.reduce((s, e) => s + (!e.anulado && e.valor?.sentido === "sai" ? e.valor.cents : 0), 0);

  function apagar(e: EventoPessoa) {
    const a = e.anotacao!;
    iniciar(async () => {
      try {
        await excluirAnotacao(a.id);
        toast("Anotação apagada.", {
          action: { label: "Desfazer", onClick: () => recriarAnotacao({ ...a, pessoa_id: pessoaId }).catch((x: Error) => toast.error(x.message)) },
        });
      } catch (x) {
        toast.error((x as Error).message);
      }
    });
  }

  return (
    <section className="rounded-xl border border-line bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-medium">Tudo que rolou</h2>
          <p className="text-[11px] text-muted">
            {eventos.length} registro(s)
            {entrou > 0 && <> · você recebeu <b className="text-emerald-300">{formatBRL(entrou)}</b></>}
            {saiu > 0 && <> · você pagou <b className="text-orange-300">{formatBRL(saiu)}</b></>}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setRecentes((v) => !v)}
            title={recentes ? "Mais recentes primeiro" : "Mais antigos primeiro"}
            className="rounded-lg border border-line p-2 text-muted hover:text-fg"
          >
            {recentes ? <ArrowDownWideNarrow size={15} /> : <ArrowUpNarrowWide size={15} />}
          </button>
          {!anotando && (
            <button
              type="button"
              onClick={() => setAnotando(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-hover"
            >
              <Plus size={13} /> Registrar algo
            </button>
          )}
        </div>
      </div>

      {anotando && <NovaAnotacao pessoaId={pessoaId} fechar={() => setAnotando(false)} />}

      <div className="mb-3 flex flex-wrap gap-1">
        {CATS.filter((c) => c.id === "tudo" || contagem.get(c.id)).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={cn("rounded-md px-2.5 py-1 text-xs", cat === c.id ? "bg-hover font-semibold text-fg" : "text-muted hover:text-fg")}
          >
            {c.rotulo}
            <span className="ml-1 text-faint">{c.id === "tudo" ? eventos.length : contagem.get(c.id)}</span>
          </button>
        ))}
      </div>

      {visiveis.length === 0 ? (
        <p className="text-sm text-muted">Nada registrado ainda.</p>
      ) : (
        <ol className="max-h-[560px] space-y-1 overflow-y-auto pr-1">
          {visiveis.slice(0, limite).map((e) => {
            const conteudo = (
              <>
                <span className="mt-0.5 w-5 shrink-0 text-center">{e.icone}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm", e.tom === "ruim" && "text-red-300", e.anulado && "text-muted line-through")}>
                    {e.texto}
                  </span>
                  <span className="block text-[11px] text-faint">
                    {e.soData ? formatData(e.em) : formatDataHora(e.em)}
                    {e.detalhe && ` · ${e.detalhe}`}
                  </span>
                </span>
                {e.valor && (
                  <span
                    className={cn(
                      "shrink-0 text-sm tabular-nums",
                      e.anulado && "line-through opacity-50",
                      e.valor.sentido === "entra" ? "text-emerald-300" : e.valor.sentido === "sai" ? "text-orange-300" : "text-muted",
                    )}
                  >
                    {e.valor.sentido === "entra" ? "+" : e.valor.sentido === "sai" ? "−" : ""}
                    {formatBRL(e.valor.cents)}
                  </span>
                )}
              </>
            );
            return (
              <li key={e.id} className="group flex items-start gap-1 rounded-lg hover:bg-hover/60">
                {e.link ? (
                  <Link href={e.link} className="flex min-w-0 flex-1 items-start gap-2 px-2 py-1.5">
                    {conteudo}
                  </Link>
                ) : (
                  <div className="flex min-w-0 flex-1 items-start gap-2 px-2 py-1.5">{conteudo}</div>
                )}
                {e.anotacao && (
                  <button type="button" onClick={() => apagar(e)} title="Apagar anotação" className="p-2 text-faint opacity-60 hover:text-red-400 group-hover:opacity-100">
                    <X size={13} />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {visiveis.length > limite && (
        <button type="button" onClick={() => setLimite((l) => l + 40)} className="mt-2 text-xs text-accent hover:underline">
          Ver mais ({visiveis.length - limite})
        </button>
      )}
    </section>
  );
}
