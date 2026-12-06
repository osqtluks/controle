import Link from "next/link";
import { formatBRL, formatLucro, type DivisaoFaturamento } from "@ct/core";

/**
 * O PONTO PRINCIPAL do app: o que entrou no mês dividido em "do fornecedor" (custo real das gramas, guardar)
 * e "seu lucro" (o que pode gastar). Faturamento nunca aparece como se fosse seu.
 */
export function DinheiroDoMes({
  div,
  vendas,
  devoFornecedorCents,
  devoFornecedorQtd,
  faltaReceberCents,
  titulo = "Dinheiro do mês",
}: {
  div: DivisaoFaturamento;
  vendas: number;
  devoFornecedorCents: number;
  devoFornecedorQtd: number;
  faltaReceberCents: number;
  /** Título do quadro (padrão "Dinheiro do mês"). */
  titulo?: string;
}) {
  const pct = (bps: number) => `${Math.round(bps / 100)}%`;
  return (
    <section aria-label={titulo} className="rounded-2xl border border-line bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">{titulo}</h2>
        <span className="text-sm text-muted">
          {vendas} venda(s) ·{" "}
          <Link href="/relatorios/fechamento" className="text-accent hover:underline">
            ver o mês inteiro
          </Link>
        </span>
      </div>

      <div className="mt-3 text-sm text-muted">Você vendeu (faturamento)</div>
      <div className="text-3xl font-bold tabular-nums">{formatBRL(div.faturamentoCents)}</div>

      {div.faturamentoCents > 0 && (
        <div className="mt-3 flex h-9 overflow-hidden rounded-lg text-sm font-semibold" role="img" aria-label={`Fornecedor ${pct(div.fornecedorBps)}, lucro ${pct(div.lucroBps)}`}>
          {div.fornecedorBps > 0 && (
            <div className="flex items-center justify-center bg-amber-400 text-black" style={{ width: `${div.fornecedorBps / 100}%` }}>
              {div.fornecedorBps >= 1200 && pct(div.fornecedorBps)}
            </div>
          )}
          {div.lucroBps > 0 && (
            <div className="flex items-center justify-center bg-emerald-400 text-black" style={{ width: `${div.lucroBps / 100}%` }}>
              {div.lucroBps >= 1200 && pct(div.lucroBps)}
            </div>
          )}
        </div>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border-2 border-amber-400/60 bg-amber-400/10 p-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-fg">
            <span className="size-3 rounded-sm bg-amber-400" aria-hidden /> Do fornecedor — não gaste
          </div>
          <div className="text-2xl font-bold tabular-nums text-fg">{formatBRL(div.fornecedorCents)}</div>
          <div className="text-sm text-muted">Custo do que saiu. Guarde para pagar e repor o estoque.</div>
        </div>
        <div className={div.prejuizo ? "rounded-xl border-2 border-red-400/60 bg-red-400/10 p-3" : "rounded-xl border-2 border-emerald-400/60 bg-emerald-400/10 p-3"}>
          <div className={div.prejuizo ? "flex items-center gap-2 text-sm font-semibold text-fg" : "flex items-center gap-2 text-sm font-semibold text-fg"}>
            <span className={div.prejuizo ? "size-3 rounded-sm bg-red-400" : "size-3 rounded-sm bg-emerald-400"} aria-hidden /> {div.prejuizo ? "Prejuízo" : "Seu lucro — isso é seu"}
          </div>
          <div className={div.prejuizo ? "text-2xl font-bold tabular-nums text-fg" : "text-2xl font-bold tabular-nums text-fg"}>{formatLucro(div.lucroCents)}</div>
          <div className="text-sm text-muted">Só esta parte pode ser gasta.</div>
        </div>
      </div>

      {(devoFornecedorCents > 0 || faltaReceberCents > 0) && (
        <ul className="mt-3 space-y-1.5 text-sm">
          {devoFornecedorCents > 0 && (
            <li>
              <Link href="/contas?tipo=pagar" className="flex flex-wrap items-baseline gap-x-2 rounded-lg bg-amber-400/10 px-3 py-2 hover:bg-amber-400/15">
                <span className="font-semibold text-fg">Você ainda deve a fornecedores:</span>
                <b className="tabular-nums text-fg">{formatBRL(devoFornecedorCents)}</b>
                <span className="text-muted">({devoFornecedorQtd} conta(s) — esse dinheiro já tem dono)</span>
              </Link>
            </li>
          )}
          {faltaReceberCents > 0 && (
            <li>
              <Link href="/contas?tipo=receber" className="flex flex-wrap items-baseline gap-x-2 rounded-lg bg-hover px-3 py-2 hover:bg-line">
                <span className="font-semibold">Ainda falta receber dos clientes:</span>
                <b className="tabular-nums">{formatBRL(faltaReceberCents)}</b>
                <span className="text-muted">(vendido, mas ainda não está na sua mão)</span>
              </Link>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
