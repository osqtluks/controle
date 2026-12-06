import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Factory, Gift, HandCoins, PackagePlus, Wallet } from "lucide-react";
import { fechamentoDoMes, formatBRL, formatLucro, somarDias, somarMeses, type Fechamento } from "@ct/core";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { DinheiroDoMes } from "@/components/dinheiro-do-mes";
import { hojeISO } from "@/lib/datas";
import { dadosFechamento } from "@/modules/relatorios/dados";
import { contasAbertas } from "@/modules/contas/dados";

export const metadata: Metadata = { title: "Fechamento do mês" };

const nomeMes = (ym: string) =>
  new Date(`${ym}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).replace(/^./, (c) => c.toUpperCase());

function Cartao({ icone: Icone, titulo, valor, nota, cor }: { icone: typeof Wallet; titulo: string; valor: string; nota?: string; cor: string }) {
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <div className="flex items-center gap-2 text-sm font-medium text-muted">
        <span className={`grid size-8 place-items-center rounded-lg ${cor}`}>
          <Icone size={18} />
        </span>
        {titulo}
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums">{valor}</div>
      {nota && <div className="text-sm text-muted">{nota}</div>}
    </div>
  );
}

/** Duas barras lado a lado (este mês × mês anterior) para faturamento e lucro. */
function Comparacao({ atual, anterior, rotAnterior }: { atual: Fechamento; anterior: Fechamento; rotAnterior: string }) {
  const linhas = [
    { rot: "Vendeu", a: atual.divisao.faturamentoCents, b: anterior.divisao.faturamentoCents, cor: "bg-sky-400" },
    { rot: "Do fornecedor", a: atual.divisao.fornecedorCents, b: anterior.divisao.fornecedorCents, cor: "bg-amber-400" },
    { rot: "Seu lucro", a: atual.divisao.lucroCents, b: anterior.divisao.lucroCents, cor: "bg-emerald-400" },
  ];
  const max = Math.max(1, ...linhas.flatMap((l) => [Math.abs(l.a), Math.abs(l.b)]));
  const w = (v: number) => `${Math.max(1, Math.round((Math.max(0, v) / max) * 100))}%`;
  return (
    <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
      <h2 className="text-base font-semibold">Comparado com {rotAnterior}</h2>
      <div className="mt-3 space-y-4">
        {linhas.map((l) => (
          <div key={l.rot}>
            <div className="mb-1 text-sm font-medium">{l.rot}</div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className={`h-6 rounded ${l.cor}`} style={{ width: w(l.a) }} />
                <span className="whitespace-nowrap text-sm font-semibold tabular-nums">{formatBRL(l.a)}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`h-6 rounded ${l.cor} opacity-40`} style={{ width: w(l.b) }} />
                <span className="whitespace-nowrap text-sm tabular-nums text-muted">{formatBRL(l.b)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">Barra cheia = este mês · barra clara = {rotAnterior}.</p>
    </section>
  );
}

async function Conteudo({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await connection();
  const sp = await searchParams;
  const hoje = hojeISO();
  const ym = sp.mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes) ? sp.mes : hoje.slice(0, 7);
  const ini = `${ym}-01`;
  const fimMes = somarDias(somarMeses(ini, 1), -1);
  const iniAnt = somarMeses(ini, -1);
  const [d, dAnt, contas] = await Promise.all([dadosFechamento(ini, fimMes), dadosFechamento(iniAnt, somarDias(ini, -1)), contasAbertas()]);
  const f = fechamentoDoMes(d);
  const fAnt = fechamentoDoMes(dAnt);
  const devoForn = contas.filter((c) => c.tipo === "pagar" && c.origem === "compra");
  const proximo = somarMeses(ini, 1).slice(0, 7);
  const emAndamento = ym === hoje.slice(0, 7);

  return (
    <div className="space-y-4">
      <nav className="flex items-center justify-between gap-2 rounded-xl border border-line bg-card p-2">
        <Link href={`/relatorios/fechamento?mes=${iniAnt.slice(0, 7)}`} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium hover:bg-hover">
          <ChevronLeft size={18} /> Anterior
        </Link>
        <div className="text-center">
          <div className="text-lg font-bold">{nomeMes(ym)}</div>
          {emAndamento && <div className="text-xs font-medium text-amber-300">mês em andamento</div>}
        </div>
        {proximo <= hoje.slice(0, 7) ? (
          <Link href={`/relatorios/fechamento?mes=${proximo}`} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium hover:bg-hover">
            Próximo <ChevronRight size={18} />
          </Link>
        ) : (
          <span className="w-24" />
        )}
      </nav>

      <DinheiroDoMes
        titulo={`Dinheiro de ${nomeMes(ym).split(" ")[0]!.toLowerCase()}`}
        div={f.divisao}
        vendas={f.vendas.vendas}
        devoFornecedorCents={devoForn.reduce((s, c) => s + c.restante_cents, 0)}
        devoFornecedorQtd={devoForn.length}
        faltaReceberCents={contas.filter((c) => c.tipo === "receber").reduce((s, c) => s + c.restante_cents, 0)}
      />

      <section>
        <h2 className="mb-2 text-base font-semibold">Como o dinheiro andou no mês</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Cartao icone={HandCoins} cor="bg-emerald-400/20 text-emerald-300" titulo="Recebido de fiado" valor={formatBRL(f.recebidoClientesCents)} nota="Pagamentos de contas a receber" />
          <Cartao
            icone={Factory}
            cor="bg-amber-400/20 text-amber-300"
            titulo="Pago aos fornecedores"
            valor={formatBRL(f.pagoFornecedoresCents)}
            nota={f.pagoOutrasCents > 0 ? `+ ${formatBRL(f.pagoOutrasCents)} em outras contas` : undefined}
          />
          <Cartao
            icone={PackagePlus}
            cor="bg-sky-400/20 text-sky-300"
            titulo="Estoque comprado"
            valor={formatBRL(f.comprasCents)}
            nota={f.comprasAPrazoCents > 0 ? `${formatBRL(f.comprasAPrazoCents)} a prazo` : "tudo à vista"}
          />
          <Cartao
            icone={Gift}
            cor="bg-fuchsia-400/20 text-fuchsia-300"
            titulo="Saiu sem venda"
            valor={formatBRL(f.saiuSemVendaCents)}
            nota={`brindes ${formatBRL(f.brindesCustoCents)} · consumo ${formatBRL(f.consumoCustoCents)} — também é do fornecedor`}
          />
        </div>
      </section>

      <Comparacao atual={f} anterior={fAnt} rotAnterior={nomeMes(iniAnt.slice(0, 7)).split(" ")[0]!.toLowerCase()} />

      <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Wallet size={18} /> Suas finanças pessoais no mês
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="text-sm text-muted">Entrou</div>
            <div className="text-xl font-bold tabular-nums text-emerald-400">{formatBRL(f.pessoal.entradasCents)}</div>
          </div>
          <div>
            <div className="text-sm text-muted">Saiu</div>
            <div className="text-xl font-bold tabular-nums text-red-400">{formatBRL(f.pessoal.saidasCents)}</div>
          </div>
          <div>
            <div className="text-sm text-muted">Sobrou</div>
            <div className="text-xl font-bold tabular-nums">{formatLucro(f.pessoal.saldoCents)}</div>
          </div>
        </div>
        {f.pessoal.saidasCents > f.divisao.lucroCents && f.divisao.lucroCents >= 0 && (
          <p className="mt-3 rounded-lg border-2 border-red-400/60 bg-red-400/10 px-3 py-2 text-sm font-medium">
            ⚠️ Você gastou {formatBRL(f.pessoal.saidasCents - f.divisao.lucroCents)} a mais do que o lucro do mês. Esse dinheiro saiu da parte do fornecedor ou de reservas.
          </p>
        )}
      </section>
    </div>
  );
}

export default function FechamentoPage({ searchParams }: PageProps<"/relatorios/fechamento">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Cabecalho titulo="Fechamento do mês" sub="O mês inteiro em uma tela: o que é do fornecedor, o que é seu e para onde o dinheiro foi." voltar="/relatorios" />
      <Suspense fallback={<Carregando linhas={4} />}>
        <Conteudo searchParams={searchParams as Promise<{ mes?: string }>} />
      </Suspense>
    </div>
  );
}
