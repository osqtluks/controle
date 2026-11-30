import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Droplets } from "lucide-react";
import { areaUniao, diasEntre, FASES, formatArea, semanaDe } from "@ct/core";
import { Cabecalho, Carregando, Secao } from "@/components/ui/pagina";
import { cn } from "@/lib/cn";
import { FUSO, hojeISO } from "@/lib/datas";
import { listarAmbientes, listarPlantas, ultimosPorPlanta } from "@/modules/cultivo/dados";
import { Calculadoras } from "@/modules/cultivo/componentes/calculadoras";
import { NovosCultivo } from "@/modules/cultivo/componentes/controles";
import { MiniAmbiente } from "@/modules/cultivo/componentes/mini-ambiente";

export const metadata: Metadata = { title: "Cultivo" };

const diaDe = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: FUSO });

async function Conteudo() {
  await connection();
  const hoje = hojeISO();
  const [ambientes, plantas, ultimos] = await Promise.all([listarAmbientes(), listarPlantas(), ultimosPorPlanta()]);
  const ativas = plantas.filter((p) => !p.arquivada && p.fase !== "finalizada");
  const outras = plantas.filter((p) => p.arquivada || p.fase === "finalizada");
  const amb = new Map(ambientes.map((a) => [a.id, a]));

  return (
    <div className="space-y-6">
      <NovosCultivo ambientes={ambientes} hoje={hoje} />

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-muted">Plantas ({ativas.length})</h2>
        {ativas.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">Nenhuma planta ainda. Comece criando um ambiente e depois a planta.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ativas.map((p) => {
              const f = FASES.find((x) => x.id === p.fase)!;
              const vida = semanaDe(p.inicio, hoje);
              const naFase = semanaDe(p.fase_desde, hoje);
              const u = ultimos.get(p.id);
              const semRega = u?.rega ? diasEntre(diaDe(u.rega), hoje) : null;
              return (
                <li key={p.id}>
                  <Link href={`/cultivo/plantas/${p.id}`} className="flex h-full gap-3 rounded-xl border border-line bg-card p-3 hover:border-accent/40">
                    <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-hover">
                      {p.foto_url ? (
                        // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária
                        <img src={p.foto_url} alt="" className="size-full object-cover" />
                      ) : (
                        <div className="grid size-full place-items-center text-2xl">{f.emoji}</div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{p.nome}</div>
                      <div className="truncate text-xs text-muted">{[p.genetica, p.tipo === "auto" ? "auto" : null, p.ambiente_id ? amb.get(p.ambiente_id)?.nome : null].filter(Boolean).join(" · ")}</div>
                      <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                          {f.emoji} {f.rotulo} · sem. {naFase.semana}
                        </span>
                        <span className="rounded-full bg-white/5 px-2 py-0.5 text-muted">dia {vida.dias}</span>
                        {semRega !== null && (
                          <span className={cn("inline-flex items-center gap-0.5 rounded-full px-2 py-0.5", semRega >= 4 ? "bg-orange-500/15 text-orange-300" : "bg-sky-500/10 text-sky-200")}>
                            <Droplets size={10} /> {semRega === 0 ? "hoje" : `há ${semRega}d`}
                          </span>
                        )}
                        {u?.medicao?.dados.vpd !== undefined && <span className="rounded-full bg-white/5 px-2 py-0.5 text-muted">VPD {u.medicao.dados.vpd.toLocaleString("pt-BR")}</span>}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-muted">Ambientes ({ambientes.filter((a) => !a.arquivado).length})</h2>
        {ambientes.length === 0 ? (
          <p className="text-sm text-muted">Nenhum ambiente. Crie um e desenhe o espaço com as medidas.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ambientes
              .filter((a) => !a.arquivado)
              .map((a) => {
                const ps = plantas.filter((p) => p.ambiente_id === a.id && !p.arquivada && p.fase !== "finalizada");
                return (
                  <li key={a.id}>
                    <Link href={`/cultivo/ambientes/${a.id}`} className="block rounded-xl border border-line bg-card p-3 hover:border-accent/40">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold">{a.nome}</span>
                        <span className="text-xs tabular-nums text-muted">{formatArea(areaUniao(a.formas))}</span>
                      </div>
                      <MiniAmbiente formas={a.formas} plantas={ps.filter((p) => p.pos_x !== null).map((p) => ({ x: p.pos_x!, y: p.pos_y! }))} />
                      <div className="text-xs text-muted">
                        {ps.length} planta(s){a.luz_watts ? ` · ${a.luz_watts} W` : ""}
                      </div>
                    </Link>
                  </li>
                );
              })}
          </ul>
        )}
      </section>

      <Secao titulo="Calculadoras">
        <Calculadoras />
      </Secao>

      {outras.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-muted">Finalizadas e arquivadas ({outras.length})</h2>
          <ul className="flex flex-wrap gap-2">
            {outras.map((p) => (
              <li key={p.id}>
                <Link href={`/cultivo/plantas/${p.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-muted hover:text-fg">
                  {FASES.find((f) => f.id === p.fase)?.emoji} {p.nome}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function CultivoPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho titulo="Cultivo" sub="Plantas, fases, diário, medições e o desenho dos seus espaços." />
      <Suspense fallback={<Carregando linhas={3} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
