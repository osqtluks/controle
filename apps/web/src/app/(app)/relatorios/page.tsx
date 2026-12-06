import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarCheck } from "lucide-react";
import {
  formatBps,
  formatBRL,
  formatGrams,
  formatLucro,
  idadeDasDividas,
  lucroEntrega,
  periodoDe,
  porDiaDaSemana,
  projecaoMes,
  rankingClientes,
  rankingProdutos,
  resumir,
  ROTULO_IDADE,
  serie,
  somarDias,
  variacaoBps,
  type FaixaIdade,
  type Preset,
} from "@ct/core";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { cn } from "@/lib/cn";
import { formatData, hojeISO } from "@/lib/datas";
import {
  comprasPorFornecedor,
  entregasDoPeriodo,
  nomesDePessoas,
  parcelasAbertas,
  previsaoClientes,
  previsaoEstoque,
  vendasDoPeriodo,
} from "@/modules/relatorios/dados";
import { GraficoBarras } from "@/modules/relatorios/componentes/grafico-barras";
import { Rankings } from "@/modules/relatorios/componentes/rankings";
import { SeletorPeriodo } from "@/modules/relatorios/componentes/seletor-periodo";

export const metadata: Metadata = { title: "Relatórios" };

const PRESETS: Preset[] = ["hoje", "7d", "30d", "mes", "mes_anterior", "3m", "6m", "12m", "ano", "custom"];
const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const ehData = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

function rotuloChave(k: string, gran: "dia" | "semana" | "mes") {
  if (gran === "mes") return `${MES_CURTO[Number(k.slice(5, 7)) - 1]}/${k.slice(2, 4)}`;
  return `${k.slice(8, 10)}/${k.slice(5, 7)}`;
}

function Cartao({
  rotulo,
  valor,
  atual,
  anterior,
  sub,
  inverso,
  cor,
}: {
  rotulo: string;
  valor: string;
  atual?: number;
  anterior?: number;
  sub?: string;
  /** Subir é ruim (ex.: descontos). */
  inverso?: boolean;
  cor?: string;
}) {
  const v = atual !== undefined && anterior !== undefined ? variacaoBps(atual, anterior) : null;
  const bom = v !== null && (inverso ? v < 0 : v > 0);
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <div className="text-sm font-medium text-muted">{rotulo}</div>
      <div className={cn("truncate text-2xl font-bold tabular-nums", cor)}>{valor}</div>
      <div className="mt-0.5 flex items-center gap-1 text-sm">
        {v !== null && v !== 0 && (
          <span className={cn("inline-flex items-center font-semibold", bom ? "text-emerald-400" : "text-red-400")}>
            {v > 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {formatBps(Math.abs(v))}
          </span>
        )}
        <span className="truncate text-muted">{sub ?? (v === null ? "sem período anterior para comparar" : "vs período anterior")}</span>
      </div>
    </div>
  );
}

const COR_IDADE: Record<FaixaIdade, { barra: string; texto: string; icone: string }> = {
  a_vencer: { barra: "bg-emerald-500/70", texto: "text-emerald-300", icone: "●" },
  hoje: { barra: "bg-amber-400", texto: "text-amber-300", icone: "◐" },
  "1_7": { barra: "bg-orange-500", texto: "text-orange-300", icone: "▲" },
  "8_30": { barra: "bg-red-500", texto: "text-red-300", icone: "▲" },
  "31_60": { barra: "bg-red-700", texto: "text-red-400", icone: "■" },
  "60_mais": { barra: "bg-red-900", texto: "text-red-500", icone: "■" },
};

async function Conteudo({ searchParams }: { searchParams: Promise<{ p?: string; de?: string; ate?: string }> }) {
  await connection();
  const hoje = hojeISO();
  const sp = await searchParams;
  const preset = (PRESETS.includes(sp.p as Preset) ? sp.p : "mes") as Preset;
  const per = periodoDe(preset, hoje, ehData(sp.de) ? sp.de : undefined, ehData(sp.ate) ? sp.ate : undefined);

  const [vs, ant, ent, entAnt, forn, nomes, estoque, abertas, cli, ult28] = await Promise.all([
    vendasDoPeriodo(per.de, per.ate),
    vendasDoPeriodo(per.antDe, per.antAte),
    entregasDoPeriodo(per.de, per.ate),
    entregasDoPeriodo(per.antDe, per.antAte),
    comprasPorFornecedor(per.de, per.ate),
    nomesDePessoas(),
    previsaoEstoque(hoje),
    parcelasAbertas(),
    previsaoClientes(hoje),
    vendasDoPeriodo(somarDias(hoje, -40), hoje),
  ]);
  const r = resumir(vs);
  const ra = resumir(ant);
  const pontos = serie(vs, per);
  const semana = porDiaDaSemana(vs);
  const lucroEnt = lucroEntrega(ent.freteCents, ent.custoCents);

  // Previsão do mês corrente (pela média dos últimos 28 dias)
  const diario = new Map<string, number>();
  for (const v of ult28) if (!v.brinde) diario.set(v.data, (diario.get(v.data) ?? 0) + v.totalCents);
  const proj = projecaoMes(diario, hoje);

  // Fluxo previsto (30 dias) e idade das dívidas a receber
  const em30 = somarDias(hoje, 30);
  const receber = abertas.filter((p) => p.tipo === "receber");
  const pagar = abertas.filter((p) => p.tipo === "pagar");
  const soma = (xs: typeof abertas, f: (p: (typeof abertas)[number]) => boolean) => xs.filter(f).reduce((s, p) => s + p.restanteCents, 0);
  const atrasadoReceber = soma(receber, (p) => !!p.vencimento && p.vencimento < hoje);
  const receber30 = soma(receber, (p) => !!p.vencimento && p.vencimento >= hoje && p.vencimento <= em30);
  const pagar30 = soma(pagar, (p) => !!p.vencimento && p.vencimento <= em30);
  const idade = idadeDasDividas(receber.map((p) => ({ restanteCents: p.restanteCents, vencimento: p.vencimento })), hoje);
  const totalIdade = idade.reduce((s, x) => s + x.cents, 0);

  const acabando = estoque
    .filter((e) => e.dias !== null && e.estoqueDg > 0)
    .sort((a, b) => a.dias! - b.dias!)
    .slice(0, 8);

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <SeletorPeriodo atual={preset} de={per.de} ate={per.ate} />
        <p className="text-xs text-muted">
          {formatData(per.de)} a {formatData(per.ate)} · comparando com {formatData(per.antDe)} a {formatData(per.antAte)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Cartao rotulo="Faturamento" valor={formatBRL(r.faturamentoCents)} atual={r.faturamentoCents} anterior={ra.faturamentoCents} />
        <Cartao rotulo="Lucro" valor={formatLucro(r.lucroCents)} atual={r.lucroCents} anterior={ra.lucroCents} cor={r.lucroCents < 0 ? "text-red-400" : "text-emerald-400"} />
        <Cartao rotulo="Margem" valor={r.margemBps !== null ? formatBps(r.margemBps) : "—"} atual={r.margemBps ?? undefined} anterior={ra.margemBps ?? undefined} />
        <Cartao rotulo="Vendas" valor={String(r.vendas)} atual={r.vendas} anterior={ra.vendas} />
        <Cartao rotulo="Ticket médio" valor={formatBRL(r.ticketMedioCents)} atual={r.ticketMedioCents} anterior={ra.ticketMedioCents} />
        <Cartao rotulo="Gramas vendidas" valor={formatGrams(r.gramasDg)} atual={r.gramasDg} anterior={ra.gramasDg} />
        <Cartao rotulo="Clientes que compraram" valor={String(r.clientes)} atual={r.clientes} anterior={ra.clientes} />
        <Cartao rotulo="Descontos dados" valor={formatBRL(r.descontosCents)} atual={r.descontosCents} anterior={ra.descontosCents} inverso />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Cartao rotulo="Frete cobrado" valor={formatBRL(r.freteCents)} atual={r.freteCents} anterior={ra.freteCents} />
        <Cartao
          rotulo="Lucro das entregas"
          valor={formatLucro(lucroEnt)}
          atual={lucroEnt}
          anterior={lucroEntrega(entAnt.freteCents, entAnt.custoCents)}
          cor={lucroEnt < 0 ? "text-red-400" : undefined}
          sub={`${ent.entregas} entrega(s) · ${ent.retiradas} retirada(s)${ent.notaMedia ? ` · ★ ${ent.notaMedia.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}` : ""}`}
        />
        <Cartao rotulo="Vendido fiado" valor={formatBRL(r.fiadoCents)} atual={r.fiadoCents} anterior={ra.fiadoCents} inverso />
        <Cartao rotulo="Brindes dados" valor={String(r.brindes)} sub={`custo ${formatBRL(r.custoBrindesCents)} (fora do lucro)`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="rounded-xl border border-line bg-card p-4">
          <h2 className="mb-3 font-medium">
            Faturamento por {per.gran === "dia" ? "dia" : per.gran === "semana" ? "semana" : "mês"}
          </h2>
          <GraficoBarras
            barras={pontos.map((p) => ({
              chave: p.chave,
              rotulo: (per.gran === "semana" ? "sem. " : "") + rotuloChave(p.chave, per.gran),
              eixo: per.gran === "dia" ? String(Number(p.chave.slice(8, 10))) : rotuloChave(p.chave, per.gran),
              valor: p.faturamentoCents,
              destaque: p.chave === hoje,
              dica: [`Faturamento ${formatBRL(p.faturamentoCents)}`, `Lucro ${formatLucro(p.lucroCents)}`, `${p.vendas} venda(s)`],
            }))}
          />
        </section>
        <section className="rounded-xl border border-line bg-card p-4">
          <h2 className="mb-3 font-medium">Por dia da semana</h2>
          <GraficoBarras
            altura={150}
            barras={semana.map((x, i) => ({
              chave: SEMANA[i]!,
              rotulo: SEMANA[i]!,
              valor: x.faturamentoCents,
              dica: [formatBRL(x.faturamentoCents), `${x.vendas} venda(s)`],
            }))}
          />
        </section>
      </div>

      <Rankings
        produtos={rankingProdutos(vs)}
        clientes={rankingClientes(vs).map((c) => ({ ...c, nome: nomes[c.clienteId] ?? "?" }))}
        fornecedores={forn}
      />

      <h2 className="pt-2 text-sm font-semibold uppercase tracking-wide text-muted">Previsão</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-card p-4">
          <h3 className="mb-2 font-medium">Este mês deve fechar em</h3>
          <div className="text-3xl font-bold tabular-nums text-emerald-300">{formatBRL(proj.projetadoCents)}</div>
          <p className="mt-1 text-xs text-muted">
            Já vendeu {formatBRL(proj.feitoCents)} · média de {formatBRL(proj.mediaDiaCents)}/dia nos últimos 28 dias × {proj.diasRestantes} dia(s) que faltam.
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/5">
            <div className="h-full rounded-full bg-emerald-500/80" style={{ width: `${proj.projetadoCents ? Math.min(100, (proj.feitoCents / proj.projetadoCents) * 100) : 0}%` }} />
          </div>
        </section>

        <section className="rounded-xl border border-line bg-card p-4">
          <h3 className="mb-2 font-medium">Dinheiro nos próximos 30 dias</h3>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">A receber (vence em 30 dias)</dt>
              <dd className="tabular-nums text-emerald-300">+{formatBRL(receber30)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">A receber já atrasado</dt>
              <dd className="tabular-nums text-orange-300">+{formatBRL(atrasadoReceber)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">A pagar (até 30 dias, com atrasados)</dt>
              <dd className="tabular-nums text-red-300">−{formatBRL(pagar30)}</dd>
            </div>
            <div className="flex justify-between border-t border-line/60 pt-1.5 font-semibold">
              <dt>Saldo previsto</dt>
              <dd className={cn("tabular-nums", receber30 + atrasadoReceber - pagar30 < 0 ? "text-red-400" : "text-emerald-400")}>
                {formatLucro(receber30 + atrasadoReceber - pagar30)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-line bg-card p-4">
          <h3 className="mb-2 font-medium">Estoque: quando acaba</h3>
          {acabando.length === 0 ? (
            <p className="text-sm text-muted">Sem vendas nos últimos 30 dias para calcular.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {acabando.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2">
                  <Link href={`/produtos/${e.id}`} className="truncate hover:underline">
                    {e.nome} <span className="text-xs text-faint">{formatGrams(e.estoqueDg)}</span>
                  </Link>
                  <span className={cn("shrink-0 text-xs tabular-nums", e.dias! <= 7 ? "font-semibold text-red-300" : e.dias! <= 15 ? "text-orange-300" : "text-muted")}>
                    {e.dias === 0 ? "acabou" : `~${e.dias} dia(s) · ${formatData(e.acabaEm).slice(0, 5)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-faint">No ritmo de venda dos últimos 30 dias.</p>
        </section>

        <section className="rounded-xl border border-line bg-card p-4">
          <h3 className="mb-2 font-medium">Clientes</h3>
          <div className="space-y-3 text-sm">
            <div>
              <div className="mb-1 text-xs text-teal-300">Devem voltar até {formatData(somarDias(hoje, 7)).slice(0, 5)}</div>
              {cli.voltam.length === 0 ? (
                <p className="text-xs text-muted">Ninguém previsto (precisa de 2+ compras para prever).</p>
              ) : (
                <ul className="space-y-1">
                  {cli.voltam.slice(0, 8).map((c) => (
                    <li key={c.id} className="flex justify-between gap-2">
                      <Link href={`/pessoas/${c.id}`} className="truncate hover:underline">{c.nome}</Link>
                      <span className="shrink-0 text-xs text-muted">
                        {c.perfil.previsaoProxima! < hoje ? `atrasou (era ${formatData(c.perfil.previsaoProxima).slice(0, 5)})` : formatData(c.perfil.previsaoProxima).slice(0, 5)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <div className="mb-1 text-xs text-orange-300">Esfriando (31–60 dias sem comprar) — vale chamar</div>
              {cli.esfriando.length === 0 ? (
                <p className="text-xs text-muted">Ninguém esfriando. 👌</p>
              ) : (
                <ul className="space-y-1">
                  {cli.esfriando.slice(0, 8).map((c) => (
                    <li key={c.id} className="flex justify-between gap-2">
                      <Link href={`/pessoas/${c.id}`} className="truncate hover:underline">{c.nome}</Link>
                      <span className="shrink-0 text-xs text-muted">{c.perfil.diasSemComprar} dias · gastou {formatBRL(c.perfil.gastoCents)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-line bg-card p-4">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="font-medium">Quem te deve: idade das dívidas</h2>
          <span className="text-sm tabular-nums text-muted">{formatBRL(totalIdade)} em aberto</span>
        </div>
        {totalIdade === 0 ? (
          <p className="text-sm text-muted">Ninguém te devendo. 🎉</p>
        ) : (
          <>
            <div className="flex h-3 gap-[2px] overflow-hidden rounded-full">
              {idade
                .filter((x) => x.cents > 0)
                .map((x) => (
                  <div key={x.faixa} className={COR_IDADE[x.faixa].barra} style={{ width: `${(x.cents / totalIdade) * 100}%` }} title={`${ROTULO_IDADE[x.faixa]}: ${formatBRL(x.cents)}`} />
                ))}
            </div>
            <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
              {idade.map((x) => (
                <li key={x.faixa} className={cn("flex justify-between gap-2", !x.cents && "opacity-40")}>
                  <span className={COR_IDADE[x.faixa].texto}>
                    {COR_IDADE[x.faixa].icone} {ROTULO_IDADE[x.faixa]}
                    {x.faixa !== "a_vencer" && x.faixa !== "hoje" ? " atrasado" : ""}
                  </span>
                  <span className="tabular-nums">
                    {formatBRL(x.cents)} <span className="text-xs text-faint">({x.n})</span>
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/contas" className="mt-2 inline-block text-xs text-accent hover:underline">
              Ver contas →
            </Link>
          </>
        )}
      </section>
    </div>
  );
}

export default function RelatoriosPage({ searchParams }: PageProps<"/relatorios">) {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho
        titulo="Relatórios"
        sub="Como as vendas estão indo, quem mais compra, o que mais sai e o que vem pela frente."
        acoes={
          <Link href="/relatorios/fechamento" className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black hover:opacity-90">
            <CalendarCheck size={16} /> Fechamento do mês
          </Link>
        }
      />
      <Suspense fallback={<Carregando linhas={4} />}>
        <Conteudo searchParams={searchParams as Promise<{ p?: string; de?: string; ate?: string }>} />
      </Suspense>
    </div>
  );
}
