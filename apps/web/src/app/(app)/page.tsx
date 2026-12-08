import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { dividirFaturamento, formatBps, formatBRL, formatGrams, formatLucro, resumoPainel, somarMeses, variacaoBps, NIVEIS_DE_ALERTA, situacaoDe, stockLevel, stockPercent } from "@ct/core";
import { StockBar } from "@/components/stock-bar";
import { MODULOS, href } from "@/modules/registry";
import { listarProdutos } from "@/modules/produtos/dados";
import { limitesDe } from "@/modules/produtos/tipos";
import { FUSO, hojeISO } from "@/lib/datas";
import { contasAbertas, parcelasDasContas } from "@/modules/contas/dados";
import { situacaoPanico } from "@/lib/panico-servidor";
import { ListaAtencao, type ParcelaAtencao } from "@/modules/contas/componentes/atencao";
import { totaisDesde } from "@/modules/vendas/dados";
import { listarConsumos } from "@/modules/consumo/dados";
import { CalendarPlus, HandCoins, Plus, ReceiptText, Wallet } from "lucide-react";
import { listarEntregadores, listarEntregas } from "@/modules/entregas/dados";
import { AtivarAvisos } from "@/modules/entregas/componentes/ativar-avisos";
import { ConfirmarEntrega } from "@/modules/entregas/componentes/confirmar-entrega";
import { lembretesDeHoje } from "@/modules/calendario/dados";
import { AcoesLembrete } from "@/modules/calendario/componentes/acoes-lembrete";
import { formatData } from "@/lib/datas";
import { ultimoBackup } from "@/modules/ajustes/dados";
import { diasEntre } from "@ct/core";
import { DinheiroDoMes } from "@/components/dinheiro-do-mes";
import { HardDriveDownload } from "lucide-react";
import { situacaoTomadas } from "@/modules/tomadas/dados";
import { AvisoTomadas } from "@/modules/tomadas/componentes/aviso-painel";

/** Lembra de baixar o backup a cada 7 dias (o plano grátis do Supabase não guarda cópias para baixar). */
async function LembreteBackup() {
  await connection();
  const ultimo = await ultimoBackup();
  const dias = ultimo ? diasEntre(new Date(ultimo).toLocaleDateString("en-CA", { timeZone: FUSO }), hojeISO()) : null;
  if (dias !== null && dias < 7) return null;
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-500/5 px-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-sky-200">{dias === null ? "Você ainda não baixou nenhum backup" : `Último backup há ${dias} dias`}</div>
        <div className="text-xs text-muted">Um arquivo com tudo, para guardar fora do sistema. Leva um segundo.</div>
      </div>
      {/* Link comum: é um download. */}
      <a href="/api/backup" download className="inline-flex items-center gap-2 rounded-lg bg-sky-500/90 px-4 py-2 text-sm font-semibold text-black hover:opacity-90">
        <HardDriveDownload size={16} /> Baixar backup
      </a>
    </section>
  );
}

/** Tomadas: próximo liga/desliga e alerta se alguma não obedeceu ou a Tuya parou de responder.
 * Só no Painel normal: no modo pânico nem é montado (e o data-mod esconde no aparelho). */
async function TomadasPainel() {
  await connection();
  const s = await situacaoTomadas();
  return s ? <AvisoTomadas s={s} /> : null;
}

/** Lembretes de hoje e os que ficaram para trás. */
async function LembretesHoje() {
  await connection();
  const hoje = hojeISO();
  const ls = await lembretesDeHoje(hoje);
  if (!ls.length) return null;
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-violet-300">Lembretes ({ls.length})</h2>
        <Link href="/calendario" className="text-xs text-muted hover:text-fg">
          Calendário →
        </Link>
      </div>
      <ul className="divide-y divide-line/60 rounded-xl border border-violet-500/30 bg-violet-500/5">
        {ls.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">
                {l.hora && <span className="mr-1.5 tabular-nums text-muted">{l.hora.slice(0, 5)}</span>}
                {l.titulo}
              </div>
              <div className="truncate text-xs text-muted">
                {l.data < hoje ? <span className="font-semibold text-red-300">desde {formatData(l.data)} · </span> : null}
                {[l.pessoa?.nome, l.detalhes].filter(Boolean).join(" · ")}
              </div>
            </div>
            <AcoesLembrete l={l} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Entregas e retiradas esperando confirmação (com aviso push de 10 em 10 min). */
async function EntregasPendentes() {
  const [pendentes, entregadores] = await Promise.all([listarEntregas({ pendentes: true }), listarEntregadores()]);
  if (!pendentes.length) return null;
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-sky-300">Entregas e retiradas ({pendentes.length})</h2>
        <AtivarAvisos />
      </div>
      {[...pendentes]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((e) => (
          <ConfirmarEntrega key={e.id} e={e} entregadores={entregadores} />
        ))}
    </section>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-card p-4">
      <h2 className="mb-3 text-sm font-medium text-muted">{titulo}</h2>
      {children}
    </section>
  );
}

async function Alertas() {
  const produtos = await listarProdutos();
  const repor = produtos
    .filter((p) => NIVEIS_DE_ALERTA.has(stockLevel(p.estoque_dg, limitesDe(p))))
    .sort((a, b) => stockPercent(a.estoque_dg, limitesDe(a)) - stockPercent(b.estoque_dg, limitesDe(b)));

  return (
    <div>
      <Bloco titulo={`Repor estoque (${repor.length})`}>
        {repor.length === 0 ? (
          <p className="text-sm text-muted">Tudo abastecido. 👌</p>
        ) : (
          <ul className="space-y-3">
            {repor.map((p) => (
              <li key={p.id}>
                <Link href={`/produtos/${p.id}`} className="block space-y-1 hover:opacity-80">
                  <span className="text-sm font-medium">{p.nome}</span>
                  <StockBar qty={p.estoque_dg} limites={limitesDe(p)} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Bloco>
    </div>
  );
}

/** Contas atrasadas (vermelho) e vencendo em até 3 dias (laranja), a receber e a pagar. */
async function Atencao() {
  await connection();
  const hoje = hojeISO();
  const contas = (await contasAbertas()).map((c) => ({ ...c, info: situacaoDe(c.restante_cents, c.proximo_vencimento, hoje) }));
  const atrasadas = contas.filter((c) => c.info.situacao === "atrasada").sort((a, b) => (b.info.dias ?? 0) - (a.info.dias ?? 0));
  const logo = contas.filter((c) => c.info.situacao === "vence_logo").sort((a, b) => (b.info.dias ?? 0) - (a.info.dias ?? 0));
  // Parcelas das contas listadas (para o "+" que abre a tabelinha no próprio card).
  const ids = [...atrasadas, ...logo].map((c) => c.id);
  const parcelas = await parcelasDasContas(ids);
  const porConta: Record<string, ParcelaAtencao[]> = {};
  for (const p of parcelas)
    (porConta[p.conta_id] ??= []).push({ ...p, info: situacaoDe(p.restante_cents, p.vencimento_atual, hoje) });
  const soma = (xs: typeof contas, t: "receber" | "pagar") => xs.filter((c) => c.tipo === t).reduce((s, c) => s + c.restante_cents, 0);

  if (!atrasadas.length && !logo.length)
    return (
      <section className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm text-emerald-300">
        Nenhuma conta atrasada nem vencendo nos próximos dias. ✓
      </section>
    );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {atrasadas.length > 0 && (
        <section className="rounded-xl border-2 border-red-500/50 bg-red-500/[0.06] p-4">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-red-300">⚠ Atrasadas ({atrasadas.length})</h2>
            <span className="text-xs text-red-300/80">
              receber {formatBRL(soma(atrasadas, "receber"))} · pagar {formatBRL(soma(atrasadas, "pagar"))}
            </span>
          </div>
          <ListaAtencao xs={atrasadas} parcelas={porConta} />
        </section>
      )}
      {logo.length > 0 && (
        <section className="rounded-xl border border-orange-500/40 bg-orange-500/[0.05] p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-orange-300">Vencem logo ({logo.length})</h2>
          <ListaAtencao xs={logo} parcelas={porConta} />
        </section>
      )}
    </div>
  );
}

function Variacao({ atual, anterior }: { atual: number; anterior: number }) {
  const v = variacaoBps(atual, anterior);
  if (v === null || v === 0) return null;
  return (
    <span className={v > 0 ? "font-semibold text-emerald-400" : "font-semibold text-red-400"}>
      {v > 0 ? "▲" : "▼"} {formatBps(Math.abs(v))}
    </span>
  );
}

/** "Me devem" e "Eu devo" (no pânico, só as contas pessoais chegam aqui). */
function CardsContas({ rua, somaRua }: { rua: (t: "receber" | "pagar") => unknown[]; somaRua: (t: "receber" | "pagar") => number }) {
  return (
    <>
      <Link href="/contas" className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 hover:bg-hover">
        <div className="text-xs text-muted">Me devem · {rua("receber").length} conta(s)</div>
        <div className="text-xl font-semibold tabular-nums text-emerald-300">{formatBRL(somaRua("receber"))}</div>
      </Link>
      <Link href="/contas" className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-4 hover:bg-hover">
        <div className="text-xs text-muted">Eu devo · {rua("pagar").length} conta(s)</div>
        <div className="text-xl font-semibold tabular-nums text-sky-300">{formatBRL(somaRua("pagar"))}</div>
      </Link>
    </>
  );
}

async function SoContas() {
  const contas = await contasAbertas();
  const rua = (t: "receber" | "pagar") => contas.filter((c) => c.tipo === t);
  const somaRua = (t: "receber" | "pagar") => rua(t).reduce((s, c) => s + c.restante_cents, 0);
  return (
    <div className="grid grid-cols-2 gap-3">
      <CardsContas rua={rua} somaRua={somaRua} />
    </div>
  );
}

/** Hoje, 7 dias e mês (comparando com o período anterior), projeção do mês, o que está na rua e o consumo. */
async function ResumoVendas() {
  await connection(); // "hoje" depende da hora da requisição, não do build
  const hoje = hojeISO();
  const iniMes = `${hoje.slice(0, 7)}-01`;
  const [vendas, contas, consumos] = await Promise.all([
    totaisDesde(`${somarMeses(iniMes, -1)}T00:00:00-03:00`),
    contasAbertas(),
    listarConsumos(),
  ]);
  const r = resumoPainel(
    vendas.map((v) => ({ dia: hojeISO(new Date(v.data)), totalCents: v.total_cents, custoCents: v.custo_cents })),
    hoje,
  );
  const blocos = [
    ["Hoje", r.hoje, r.ontem, "ontem"],
    ["Últimos 7 dias", r.semana, r.semanaAnterior, "7 dias antes"],
    ["Este mês", r.mes, r.mesAnteriorAteHoje, "mês passado até hoje"],
  ] as const;
  const rua = (t: "receber" | "pagar") => contas.filter((c) => c.tipo === t);
  const somaRua = (t: "receber" | "pagar") => rua(t).reduce((s, c) => s + c.restante_cents, 0);
  const consMes = consumos.filter((c) => !c.desfeito_em && c.data >= iniMes);

  const devoFornecedor = rua("pagar").filter((c) => c.origem === "compra");

  return (
    <div className="space-y-3">
      <DinheiroDoMes
        div={dividirFaturamento(r.mes.faturamentoCents, r.mes.faturamentoCents - r.mes.lucroCents)}
        vendas={r.mes.vendas}
        devoFornecedorCents={devoFornecedor.reduce((s, c) => s + c.restante_cents, 0)}
        devoFornecedorQtd={devoFornecedor.length}
        faltaReceberCents={somaRua("receber")}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        {blocos.map(([rotulo, b, ant, rotAnt]) => (
          <Link key={rotulo} href="/relatorios" className="rounded-xl border border-line bg-card p-4 hover:bg-hover">
            <div className="text-xs text-muted">
              {rotulo} · {b.vendas} venda(s)
            </div>
            <div className="text-xl font-semibold tabular-nums">{formatBRL(b.faturamentoCents)}</div>
            <div className={b.lucroCents < 0 ? "text-sm font-medium text-red-400" : "text-sm font-medium text-emerald-400"}>{formatLucro(b.lucroCents)} de lucro</div>
            <div className="text-sm tabular-nums text-muted">{formatBRL(b.faturamentoCents - b.lucroCents)} do fornecedor</div>
            <div className="mt-1 flex flex-wrap gap-x-1.5 text-xs text-faint">
              <Variacao atual={b.faturamentoCents} anterior={ant.faturamentoCents} />
              <span>
                {rotAnt}: {formatBRL(ant.faturamentoCents)}
              </span>
            </div>
          </Link>
        ))}
      </div>
      {r.projecao.mediaDiaCents > 0 && r.projecao.diasRestantes > 0 && (
        <p className="rounded-xl border border-line bg-card px-4 py-2.5 text-sm text-muted">
          No ritmo dos últimos 28 dias ({formatBRL(r.projecao.mediaDiaCents)}/dia), o mês deve fechar em{" "}
          <b className="tabular-nums text-fg">{formatBRL(r.projecao.projetadoCents)}</b>
          <span className="text-faint"> · faltam {r.projecao.diasRestantes} dias</span>.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <CardsContas rua={rua} somaRua={somaRua} />
        <Link href="/consumo" className="col-span-2 rounded-xl border border-line bg-card p-4 hover:bg-hover sm:col-span-1">
          <div className="text-xs text-muted">Consumo no mês · {consMes.length} vez(es)</div>
          <div className="text-xl font-semibold tabular-nums">{formatGrams(consMes.reduce((s, c) => s + c.quantidade_dg, 0))}</div>
          <div className="text-xs text-faint">custo {formatBRL(consMes.reduce((s, c) => s + c.custo_cents, 0))}</div>
        </Link>
      </div>
    </div>
  );
}

const ATALHOS = [
  ["/contas/nova", ReceiptText, "Nova conta"],
  ["/contas?tipo=pagar", HandCoins, "Quitar dívida"],
  ["/calendario?novo=1", CalendarPlus, "Registrar evento"],
  ["/financas#lancar", Wallet, "Registrar finanças"],
] as const;

/** Modo pânico: nada de vendas/estoque; só os atalhos pessoais, lembretes e as contas pessoais
 * (e cada pedaço só se o módulo dele ficou visível). */
function PainelPanico({ somem }: { somem: Set<string> }) {
  const fica = (m: string) => !somem.has(m);
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        {ATALHOS.filter(([h]) => h === "/contas/nova" || h === "/financas#lancar").map(([h, Icone, rotulo]) => (
          <Link
            key={h}
            href={h}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-card px-4 py-2.5 text-sm font-medium hover:border-accent/50 hover:text-accent"
          >
            <Icone size={16} /> {rotulo}
          </Link>
        ))}
      </div>
      {fica("calendario") && (
        <Suspense fallback={null}>
          <LembretesHoje />
        </Suspense>
      )}
      {fica("contas") && (
        <>
          <Suspense fallback={<div className="h-32 animate-pulse rounded-xl border border-line bg-card" />}>
            <Atencao />
          </Suspense>
          <Suspense fallback={<div className="h-24 animate-pulse rounded-xl border border-line bg-card" />}>
            <SoContas />
          </Suspense>
        </>
      )}
      <Modulos />
    </>
  );
}

async function CorpoPainel() {
  const pan = await situacaoPanico();
  if (pan.ativo) return <PainelPanico somem={pan.somem} />;
  return (
    <>
      {/* Atalhos do dia a dia. */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
        <Link href="/vendas/nova" className="col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black hover:opacity-90 sm:col-span-1">
          <Plus size={16} /> Nova venda
        </Link>
        {ATALHOS.map(([h, Icone, rotulo]) => (
          <Link
            key={h}
            href={h}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-card px-4 py-2.5 text-sm font-medium hover:border-accent/50 hover:text-accent"
          >
            <Icone size={16} /> {rotulo}
          </Link>
        ))}
      </div>

      <Suspense fallback={null}>
        <EntregasPendentes />
      </Suspense>

      <Suspense fallback={null}>
        <LembretesHoje />
      </Suspense>

      <Suspense fallback={null}>
        <TomadasPainel />
      </Suspense>

      <Suspense fallback={null}>
        <LembreteBackup />
      </Suspense>

      <Suspense fallback={<div className="h-32 animate-pulse rounded-xl border border-line bg-card" />}>
        <Atencao />
      </Suspense>

      <Suspense fallback={<div className="h-48 animate-pulse rounded-xl border border-line bg-card" />}>
        <ResumoVendas />
      </Suspense>

      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl border border-line bg-card" />}>
        <Alertas />
      </Suspense>

      <Modulos />
    </>
  );
}

/** Cartões dos módulos (os que somem no pânico ficam escondidos pelo data-mod). */
function Modulos() {
  return (
      <section>
        <h2 className="mb-3 text-sm font-medium text-muted">Módulos</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODULOS.filter((m) => m.slug).map((m) => {
            const Icon = m.icon;
            return (
              <Link
                key={m.slug}
                href={href(m)}
                data-mod={m.slug}
                className="rounded-xl border border-line bg-card p-4 transition-colors hover:bg-hover"
              >
                <Icon size={20} strokeWidth={1.75} className="mb-3 text-accent" />
                <div className="font-medium">{m.label}</div>
                <div className="text-xs text-muted">{m.resumo}</div>
                <div className="mt-2 text-xs text-faint">{m.pronto ? "Disponível" : `Fase ${m.fase}`}</div>
              </Link>
            );
          })}
        </div>
      </section>
  );
}

export default function Painel() {
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Painel</h1>
        <p className="text-sm text-muted">O que precisa da sua atenção agora.</p>
      </header>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-xl border border-line bg-card" />}>
        <CorpoPainel />
      </Suspense>
    </div>
  );
}
