"use client";

import { useEffect, useState, useTransition } from "react";
import { AlarmClock, Loader2, Plus, Timer, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import type { Agendamento } from "@/lib/tuya";
import { aplicarCiclo, definirTimer, desfazerCiclo, excluirAgendamento, mudarAgendamento, novoAgendamento, programacaoDa } from "../acoes";

const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"];
const NOMES_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const PRESETS = [15, 30, 60, 120, 240, 480];

function rotuloDias(dias: string, data: string | null): string {
  if (dias === "1111111") return "todo dia";
  if (dias === "0111110") return "seg a sex";
  if (dias === "1000001") return "fim de semana";
  if (dias === "0000000") return data ? `uma vez (${data.slice(6, 8)}/${data.slice(4, 6)})` : "uma vez";
  return [...dias].map((d, i) => (d === "1" ? NOMES_DIAS[i]!.slice(0, 3) : null)).filter(Boolean).join(", ");
}

const fmtMin = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);

/** Timer e agendamentos de uma saída, como no app da Tuya (ficam na nuvem: funcionam com o sistema fechado). */
/** Ciclos fixos, todo dia. Todos começam às 12:30: noturnos à meia-noite e meia, diurnos ao meio-dia e meia. */
const CICLOS = [
  { nome: "Noturno 12×12", inicio: "00:30", ligada: 12 },
  { nome: "Diurno 12×12", inicio: "12:30", ligada: 12 },
  { nome: "Noturno 18×6", inicio: "00:30", ligada: 18 },
  { nome: "Diurno 18×6", inicio: "12:30", ligada: 18 },
];

const somarHoras = (hora: string, h: number) => {
  const [hh, mm] = hora.split(":").map(Number) as [number, number];
  return `${String((hh + h) % 24).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};

export function Programacao({ id, nome, onFechar, onMudou }: { id: string; nome: string; onFechar: () => void; onMudou?: () => void }) {
  const [dados, setDados] = useState<{ ligada: boolean | null; contagemS: number | null; agendamentos: Agendamento[]; avisoAgendamentos: string | null } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const [minutos, setMinutos] = useState("");
  const [hora, setHora] = useState("");
  const [dias, setDias] = useState("1111111");
  const [ligar, setLigar] = useState(true);
  const [restante, setRestante] = useState<number | null>(null);
  const [inicioCiclo, setInicioCiclo] = useState("06:00");

  const carregar = () =>
    iniciar(async () => {
      const r = await programacaoDa(id);
      if ("erro" in r) return void setErro(r.erro);
      setErro(null);
      setDados(r);
      setRestante(r.contagemS);
    });
  useEffect(carregar, [id]);

  // Contagem do timer andando na tela.
  useEffect(() => {
    if (!restante) return;
    const t = setInterval(() => setRestante((s) => (s && s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [restante]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onFechar]);

  const timer = (m: number) =>
    iniciar(async () => {
      const r = await definirTimer(id, m);
      if ("erro" in r) return void toast.error(r.erro);
      toast.success(m ? `Timer de ${fmtMin(m)} ligado.` : "Timer cancelado.");
      setRestante(m * 60);
      setMinutos("");
    });

  const criar = () =>
    iniciar(async () => {
      const r = await novoAgendamento(id, { hora, dias, ligar });
      if ("erro" in r) return void toast.error(r.erro);
      toast.success(`Agendado: ${ligar ? "liga" : "desliga"} às ${hora}, ${rotuloDias(dias, null)}.`);
      setHora("");
      const p = await programacaoDa(id);
      if (!("erro" in p)) setDados(p);
      onMudou?.();
    });

  const ciclo = (inicio: string, horas: number) =>
    iniciar(async () => {
      const r = await aplicarCiclo(id, { inicio, horasLigada: horas });
      if ("erro" in r) return void toast.error(r.erro);
      const p = await programacaoDa(id);
      if (!("erro" in p)) setDados(p);
      onMudou?.();
      toast.success(`Pronto: liga ${r.liga} e desliga ${r.desliga}, todo dia.`, {
        duration: 12_000,
        action: {
          label: "Desfazer",
          onClick: () =>
            void desfazerCiclo(id, r.novos, r.removidos).then((x) => {
              if ("erro" in x) toast.error(x.erro);
              else {
                carregar();
                onMudou?.();
              }
            }),
        },
      });
    });

  const apagar = (a: Agendamento) =>
    iniciar(async () => {
      const r = await excluirAgendamento(id, a.id);
      if ("erro" in r) return void toast.error(r.erro);
      setDados((d) => d && { ...d, agendamentos: d.agendamentos.filter((x) => x.id !== a.id) });
      onMudou?.();
      const valor = a.acoes[0]?.valor === true;
      toast(`Agendamento das ${a.hora} apagado.`, {
        duration: 10_000,
        action: {
          label: "Desfazer",
          onClick: () =>
            void novoAgendamento(id, { hora: a.hora, dias: a.dias, ligar: valor }).then((x) => {
              if ("erro" in x) toast.error(x.erro);
              else carregar();
            }),
        },
      });
    });

  const alternarAtivo = (a: Agendamento) =>
    iniciar(async () => {
      const r = await mudarAgendamento(id, a.id, !a.ativo);
      if ("erro" in r) return void toast.error(r.erro);
      setDados((d) => d && { ...d, agendamentos: d.agendamentos.map((x) => (x.id === a.id ? { ...x, ativo: !a.ativo } : x)) });
      onMudou?.();
    });

  const mm = restante ? Math.floor(restante / 60) : 0;
  const ss = restante ? restante % 60 : 0;
  const ordenados = [...(dados?.agendamentos ?? [])].sort((a, b) => a.hora.localeCompare(b.hora));

  return (
    <div role="dialog" aria-modal="true" aria-label={`Timer e agendamentos de ${nome}`} className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" onClick={onFechar}>
      <div className="max-h-[90vh] w-full max-w-md space-y-5 overflow-y-auto rounded-t-2xl border border-line bg-panel p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">{nome}</h2>
            <p className="text-sm text-muted">
              {dados ? (dados.ligada === null ? "estado desconhecido" : dados.ligada ? "ligada agora" : "desligada agora") : "lendo…"}
              {" · "}fica salvo na nuvem da Tuya: funciona com o sistema fechado.
            </p>
          </div>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="rounded p-1 text-muted hover:text-fg">
            <X size={20} />
          </button>
        </div>

        {erro && <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{erro}</p>}

        {/* Timer */}
        <section className="space-y-2">
          <h3 className="flex items-center gap-2 font-medium">
            <Timer size={17} className="text-accent" /> Timer
          </h3>
          {restante ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent/10 p-3">
              <span className="text-sm">
                {dados?.ligada ? "Desliga" : "Liga"} em <b className="tabular-nums">{mm}:{String(ss).padStart(2, "0")}</b>
              </span>
              <button type="button" onClick={() => timer(0)} disabled={pendente} className="rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:text-fg">
                Cancelar timer
              </button>
            </div>
          ) : (
            <p className="text-sm text-muted">Daqui a quanto tempo a saída {dados?.ligada ? "desliga" : "liga"}:</p>
          )}
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((m) => (
              <button key={m} type="button" onClick={() => timer(m)} disabled={pendente || !dados} className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-accent/50 disabled:opacity-40">
                {fmtMin(m)}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={1440}
              value={minutos}
              onChange={(e) => setMinutos(e.target.value)}
              placeholder="Outro (minutos)"
              aria-label="Minutos do timer"
              className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-sm"
            />
            <button type="button" onClick={() => timer(Number(minutos))} disabled={pendente || !dados || !(Number(minutos) >= 1)} className="rounded-lg bg-accent px-4 text-sm font-semibold text-black disabled:opacity-40">
              Ligar timer
            </button>
          </div>
        </section>

        {/* Agendamentos */}
        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-medium">
            <AlarmClock size={17} className="text-accent" /> Agendamentos
          </h3>
          {dados?.avisoAgendamentos && <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">{dados.avisoAgendamentos}</p>}

          <div className="space-y-3 rounded-lg border border-accent/30 bg-accent/5 p-3">
            <div className="text-sm font-medium">Ciclo pronto (todo dia, domingo a domingo)</div>
            <div className="grid grid-cols-2 gap-2">
              {CICLOS.map((c) => (
                <button
                  key={c.nome}
                  type="button"
                  onClick={() => ciclo(c.inicio, c.ligada)}
                  disabled={pendente || !dados}
                  className="rounded-lg border border-accent/50 bg-bg px-3 py-2.5 text-left hover:bg-accent/10 disabled:opacity-40"
                >
                  <div className="text-sm font-bold">{c.nome}</div>
                  <div className="text-xs tabular-nums text-muted">
                    liga {c.inicio} · desliga {somarHoras(c.inicio, c.ligada)}
                  </div>
                </button>
              ))}
            </div>
            <details className="text-sm">
              <summary className="cursor-pointer text-muted hover:text-fg">Outro horário</summary>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-muted">
                  Liga às
                  <input type="time" value={inicioCiclo} onChange={(e) => setInicioCiclo(e.target.value)} aria-label="Hora de ligar" className="rounded-lg border border-line bg-bg px-3 py-1.5 text-base tabular-nums text-fg" />
                </label>
                {[12, 18].map((h) => (
                  <button key={h} type="button" onClick={() => ciclo(inicioCiclo, h)} disabled={pendente || !dados || !inicioCiclo} className="rounded-lg border border-line px-3 py-1.5 hover:border-accent/50 disabled:opacity-40">
                    {h}×{24 - h} (desliga {inicioCiclo ? somarHoras(inicioCiclo, h) : "--:--"})
                  </button>
                ))}
              </div>
            </details>
            {!!dados?.agendamentos.length && <p className="text-xs text-amber-300">Substitui os {dados.agendamentos.length} agendamento(s) desta saída (dá para desfazer).</p>}
          </div>
          {!dados && !erro ? (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Loader2 size={15} className="animate-spin" /> Lendo da Tuya…
            </div>
          ) : ordenados.length === 0 ? (
            <p className="text-sm text-muted">Nenhum agendamento ainda.</p>
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {ordenados.map((a) => (
                <li key={a.id} className={cn("flex items-center gap-3 px-3 py-2.5", !a.ativo && "opacity-50")}>
                  <div className="text-xl font-semibold tabular-nums">{a.hora}</div>
                  <div className="min-w-0 flex-1 text-sm">
                    <div className={a.acoes[0]?.valor === true ? "font-medium text-emerald-300" : "font-medium text-orange-300"}>{a.acoes[0]?.valor === true ? "Liga" : "Desliga"}</div>
                    <div className="text-muted">{rotuloDias(a.dias, a.data)}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={a.ativo}
                    aria-label={a.ativo ? "Pausar agendamento" : "Reativar agendamento"}
                    onClick={() => alternarAtivo(a)}
                    disabled={pendente}
                    className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", a.ativo ? "bg-accent" : "bg-white/15")}
                  >
                    <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", a.ativo ? "left-[22px]" : "left-0.5")} />
                  </button>
                  <button type="button" onClick={() => apagar(a)} disabled={pendente} aria-label="Apagar agendamento" className="rounded p-1 text-faint hover:text-red-300">
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <details className="space-y-3 rounded-lg border border-line bg-card p-3">
            <summary className="cursor-pointer text-sm text-muted hover:text-fg">Horário avulso (avançado)</summary>
            <p className="mt-2 text-xs text-amber-300">Para luz use os ciclos prontos acima. Um horário avulso soma aos que já existem e pode bagunçar o ciclo.</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora" className="rounded-lg border border-line bg-bg px-3 py-2 text-base tabular-nums" />
              <div role="radiogroup" aria-label="Ação" className="inline-flex rounded-lg border border-line p-0.5">
                {[true, false].map((v) => (
                  <button
                    key={String(v)}
                    type="button"
                    role="radio"
                    aria-checked={ligar === v}
                    onClick={() => setLigar(v)}
                    className={cn("rounded-md px-3 py-1.5 text-sm", ligar === v ? "bg-accent font-semibold text-black" : "text-muted hover:text-fg")}
                  >
                    {v ? "Ligar" : "Desligar"}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-1.5" role="group" aria-label="Dias da semana">
              {DIAS.map((d, i) => {
                const marcado = dias[i] === "1";
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={marcado}
                    aria-label={NOMES_DIAS[i]}
                    onClick={() => setDias((x) => x.slice(0, i) + (marcado ? "0" : "1") + x.slice(i + 1))}
                    className={cn("grid size-9 place-items-center rounded-full border text-sm font-medium", marcado ? "border-accent bg-accent/20 text-accent" : "border-line text-muted")}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted">{dias === "0000000" ? "Nenhum dia marcado: roda uma vez só (hoje, ou amanhã se a hora já passou)." : `Repete: ${rotuloDias(dias, null)}.`}</p>
            <button type="button" onClick={criar} disabled={pendente || !dados || !hora} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40">
              {pendente ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Adicionar horário avulso{hora ? ` (${ligar ? "liga" : "desliga"} ${hora})` : ""}
            </button>
          </details>
        </section>

        <div className="space-y-2 border-t border-line pt-4">
          <p className="text-center text-xs text-muted">Tudo aqui vale na hora, sem precisar salvar.</p>
          <button type="button" onClick={onFechar} className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black">
            Pronto
          </button>
        </div>
      </div>
    </div>
  );
}
