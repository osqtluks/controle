"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { mesAnterior, mesSeguinte, type DiaGrade } from "@ct/core";
import { cn } from "@/lib/cn";
import { formatData } from "@/lib/datas";
import { CAMADAS, type Camada, type EventoAgenda, type Lembrete } from "../tipos";
import { AcoesLembrete } from "./acoes-lembrete";
import { FormLembrete } from "./form-lembrete";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const DIA_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const COR = new Map(CAMADAS.map((c) => [c.id, c]));

function tituloDia(d: string, hoje: string) {
  const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
  const rel = d === hoje ? "Hoje · " : "";
  return `${rel}${DIA_SEMANA[dow]}, ${formatData(d).slice(0, 5)}`;
}

function Evento({ e, pessoas }: { e: EventoAgenda; pessoas: { id: string; nome: string }[] }) {
  const [editando, setEditando] = useState<Lembrete | null>(null);
  const c = COR.get(e.camada)!;
  if (editando) return <FormLembrete pessoas={pessoas} data={e.data} lembrete={editando} fechar={() => setEditando(null)} />;
  const corpo = (
    <span className="min-w-0 flex-1">
      <span className={cn("block text-sm", e.feito && "text-muted line-through decoration-white/30", e.alerta === "atrasado" && "text-red-300", e.alerta === "hoje" && "text-orange-200")}>
        {e.hora && <span className="mr-1.5 tabular-nums text-muted">{e.hora}</span>}
        {e.titulo}
      </span>
      {e.detalhe && <span className="block truncate text-[11px] text-faint">{e.detalhe}</span>}
    </span>
  );
  return (
    <li className="flex items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-hover/60">
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", c.ponto)} />
      {e.link ? (
        <Link href={e.link} className="flex min-w-0 flex-1">
          {corpo}
        </Link>
      ) : (
        corpo
      )}
      {e.alerta === "atrasado" && !e.lembrete && <span className="shrink-0 rounded bg-red-500/20 px-1.5 text-[10px] font-bold text-red-300">ATRASADO</span>}
      {e.lembrete && <AcoesLembrete l={e.lembrete} editar={() => setEditando(e.lembrete!)} />}
    </li>
  );
}

export function Calendario({
  anoMes,
  grade,
  eventos,
  hoje,
  diaInicial,
  pessoas,
  criarAoAbrir = false,
  camadas = CAMADAS.map((c) => c.id),
}: {
  anoMes: string;
  grade: DiaGrade[];
  eventos: EventoAgenda[];
  hoje: string;
  diaInicial: string;
  pessoas: { id: string; nome: string }[];
  /** Veio do botão "Registrar evento" do Painel: já abre o formulário. */
  criarAoAbrir?: boolean;
  /** Camadas que existem agora (no modo pânico, as de módulos escondidos nem aparecem). */
  camadas?: Camada[];
}) {
  const [dia, setDia] = useState(diaInicial);
  const [ocultas, setOcultas] = useState<Set<Camada>>(new Set());
  const [criando, setCriando] = useState(criarAoAbrir);

  const porDia = useMemo(() => {
    const m = new Map<string, EventoAgenda[]>();
    for (const e of eventos) if (!ocultas.has(e.camada)) m.set(e.data, [...(m.get(e.data) ?? []), e]);
    return m;
  }, [eventos, ocultas]);
  const contagem = useMemo(() => {
    const m = new Map<Camada, number>();
    for (const e of eventos) if (e.data.startsWith(anoMes)) m.set(e.camada, (m.get(e.camada) ?? 0) + 1);
    return m;
  }, [eventos, anoMes]);
  const doDia = porDia.get(dia) ?? [];
  const [a, m] = anoMes.split("-").map(Number);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Link href={`/calendario?mes=${mesAnterior(anoMes)}`} className="rounded-lg border border-line p-2 hover:bg-hover" aria-label="Mês anterior">
              <ChevronLeft size={16} />
            </Link>
            <h2 className="min-w-40 text-center text-lg font-semibold">
              {MESES[m! - 1]} {a}
            </h2>
            <Link href={`/calendario?mes=${mesSeguinte(anoMes)}`} className="rounded-lg border border-line p-2 hover:bg-hover" aria-label="Próximo mês">
              <ChevronRight size={16} />
            </Link>
            {!hoje.startsWith(anoMes) && (
              <Link href="/calendario" className="ml-1 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-hover">
                Hoje
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCriando(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-400 px-3 py-2 text-sm font-semibold text-black"
          >
            <Plus size={15} /> Lembrete
          </button>
        </div>

        <div className="flex flex-wrap gap-1">
          {CAMADAS.filter((c) => camadas.includes(c.id)).map((c) => {
            const off = ocultas.has(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setOcultas((s) => {
                    const n = new Set(s);
                    if (off) n.delete(c.id);
                    else n.add(c.id);
                    return n;
                  })
                }
                className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs", off ? "border-line text-faint line-through" : "border-white/15")}
              >
                <span className={cn("size-2 rounded-full", c.ponto, off && "opacity-30")} />
                {c.rotulo}
                {!!contagem.get(c.id) && <span className="text-faint">{contagem.get(c.id)}</span>}
              </button>
            );
          })}
        </div>

        <div className="overflow-hidden rounded-xl border border-line bg-card">
          <div className="grid grid-cols-7 border-b border-line text-center text-[11px] uppercase tracking-wide text-faint">
            {SEMANA.map((s) => (
              <div key={s} className="py-2">
                {s}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {grade.map((g) => {
              const es = porDia.get(g.data) ?? [];
              const atrasado = es.some((e) => e.alerta === "atrasado");
              const sel = g.data === dia;
              return (
                <button
                  key={g.data}
                  type="button"
                  onClick={() => setDia(g.data)}
                  className={cn(
                    "flex min-h-16 flex-col items-stretch gap-0.5 border-b border-r border-line/60 p-1 text-left sm:min-h-24",
                    !g.doMes && "bg-bg/40 text-faint",
                    sel && "bg-violet-500/10 ring-2 ring-inset ring-violet-400/70",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-6 place-items-center self-start rounded-full text-xs",
                      g.data === hoje && "bg-accent font-bold text-black",
                      atrasado && g.data !== hoje && "text-red-300",
                    )}
                  >
                    {Number(g.data.slice(8))}
                  </span>
                  {/* celular: pontinhos */}
                  <span className="flex flex-wrap gap-0.5 sm:hidden">
                    {[...new Set(es.map((e) => e.camada))].map((c) => (
                      <span key={c} className={cn("size-1.5 rounded-full", COR.get(c)!.ponto)} />
                    ))}
                  </span>
                  {/* PC: até 3 itens */}
                  <span className="hidden flex-col gap-0.5 sm:flex">
                    {es.slice(0, 3).map((e) => (
                      <span
                        key={e.id}
                        className={cn(
                          "truncate rounded px-1 py-0.5 text-[10px] leading-tight",
                          COR.get(e.camada)!.cor,
                          e.feito && "opacity-50 line-through",
                          e.alerta === "atrasado" && "ring-1 ring-red-400/60",
                        )}
                      >
                        {e.hora ? `${e.hora} ` : ""}
                        {e.titulo}
                      </span>
                    ))}
                    {es.length > 3 && <span className="px-1 text-[10px] text-faint">+{es.length - 3}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-6 lg:self-start">
        <section className="rounded-xl border border-line bg-card p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="font-medium first-letter:uppercase">{tituloDia(dia, hoje)}</h3>
            {!criando && (
              <button type="button" onClick={() => setCriando(true)} className="inline-flex items-center gap-1 text-xs text-violet-300 hover:underline">
                <Plus size={13} /> Lembrete neste dia
              </button>
            )}
          </div>
          {criando && (
            <div className="mb-3">
              <FormLembrete pessoas={pessoas} data={dia} fechar={() => setCriando(false)} />
            </div>
          )}
          {doDia.length === 0 ? (
            <p className="text-sm text-muted">Nada neste dia.</p>
          ) : (
            <ul className="space-y-0.5">
              {doDia.map((e) => (
                <Evento key={e.id} e={e} pessoas={pessoas} />
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
