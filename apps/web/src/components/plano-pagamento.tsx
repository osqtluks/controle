"use client";

import { ajustarParcelas, formatBRL, gerarParcelas, gerarParcelasPorValor, parseBRL, type Intervalo, type ParcelaPlano } from "@ct/core";
import { cn } from "@/lib/cn";
import { formatData, hojeISO } from "@/lib/datas";

/** Como o fiado vai ser pago: uma data só, ou em parcelas ("R$ 100 por semana", "4x quinzenal"). */
export interface RegraPlano {
  tipo: "data" | "parcelado";
  /** Data única (tipo "data") ou da 1ª parcela (tipo "parcelado"). */
  data: string;
  intervalo: Intervalo;
  dividir: "valor" | "vezes";
  porVez: string;
  vezes: string;
  /** Mudanças feitas à mão em cada parcela (texto como digitado). A última fecha o total sozinha. */
  ajustes?: ({ valor?: string; vencimento?: string } | null)[];
  /** Entrada: parte que ele já paga agora (texto como digitado). As parcelas dividem só o resto. */
  entrada?: string;
  entradaForma?: FormaEntrada;
}

export type FormaEntrada = "pix" | "dinheiro" | "cartao" | "transferencia" | "outro";
const FORMAS: { id: FormaEntrada; nome: string }[] = [
  { id: "pix", nome: "Pix" },
  { id: "dinheiro", nome: "Dinheiro" },
  { id: "cartao", nome: "Cartão" },
  { id: "transferencia", nome: "Transferência" },
  { id: "outro", nome: "Outro" },
];
const PORCENTAGENS = [10, 15, 20, 25, 50];

/** Entrada em centavos (0 = sem entrada; null = valor inválido). */
export function entradaCents(r: RegraPlano): number | null {
  const t = r.entrada?.trim();
  if (!t) return 0;
  const v = parseBRL(t);
  return v === null || v < 0 ? null : v;
}

/** O que vai para o servidor como entrada (null = sem entrada). */
export function entradaParaEnvio(r: RegraPlano): { valor_cents: number; forma: FormaEntrada } | null {
  const v = entradaCents(r);
  return v && v > 0 ? { valor_cents: v, forma: r.entradaForma ?? "pix" } : null;
}

function ajustesConvertidos(r: RegraPlano) {
  return (r.ajustes ?? []).map((a) =>
    a ? { valorCents: a.valor?.trim() ? (parseBRL(a.valor) ?? -1) : undefined, vencimento: a.vencimento || undefined } : null,
  );
}

export const REGRA_INICIAL: RegraPlano = { tipo: "data", data: "", intervalo: "semanal", dividir: "valor", porVez: "", vezes: "4" };

const INTERVALOS: { id: Intervalo; nome: string; cada: string }[] = [
  { id: "semanal", nome: "Por semana", cada: "semana" },
  { id: "quinzenal", nome: "A cada 15 dias", cada: "15 dias" },
  { id: "mensal", nome: "Por mês", cada: "mês" },
];

/** Parcelas que a regra gera para `total` (vazio se ainda falta informação). */
export function parcelasDaRegra(r: RegraPlano, total: number): { parcelas: ParcelaPlano[]; erro?: string } {
  if (r.tipo !== "parcelado" || total <= 0 || !r.data) return { parcelas: [] };
  try {
    if (r.dividir === "valor") {
      const v = parseBRL(r.porVez);
      if (v === null || v <= 0) return { parcelas: [] };
      return { parcelas: ajustarParcelas(gerarParcelasPorValor(total, v, r.data, r.intervalo), ajustesConvertidos(r)) };
    }
    const n = Number(r.vezes);
    if (!Number.isInteger(n) || n < 1) return { parcelas: [] };
    return { parcelas: ajustarParcelas(gerarParcelas(total, n, r.data, r.intervalo), ajustesConvertidos(r)) };
  } catch (e) {
    return { parcelas: [], erro: (e as Error).message };
  }
}

/** O que vai para o servidor (o banco remonta as parcelas com o total real). */
export function regraParaEnvio(r: RegraPlano): {
  intervalo: Intervalo;
  primeiro: string;
  vezes?: number;
  por_vez_cents?: number;
  ajustes?: ({ valor_cents?: number; vencimento?: string } | null)[];
} | null {
  if (r.tipo !== "parcelado" || !r.data) return null;
  const aj = ajustesConvertidos(r).map((a) => (a ? { valor_cents: a.valorCents, vencimento: a.vencimento } : null));
  const ajustes = aj.some(Boolean) ? aj : undefined;
  if (r.dividir === "valor") {
    const v = parseBRL(r.porVez);
    return v && v > 0 ? { intervalo: r.intervalo, primeiro: r.data, por_vez_cents: v, ajustes } : null;
  }
  const n = Number(r.vezes);
  return Number.isInteger(n) && n >= 1 ? { intervalo: r.intervalo, primeiro: r.data, vezes: n, ajustes } : null;
}

const BOTAO = "rounded-md px-2.5 py-1.5 text-xs";

export function PlanoPagamento({
  regra,
  mudar,
  total: totalVenda,
  comEntrada = false,
}: {
  regra: RegraPlano;
  mudar: (r: RegraPlano) => void;
  total: number;
  /** Mostra o campo "Entrada" (venda nova; ao corrigir, os pagamentos já feitos passam para a nova). */
  comEntrada?: boolean;
}) {
  const ent = comEntrada ? entradaCents(regra) : 0;
  const entradaErro = ent === null ? "Entrada inválida. Ex.: 200,00" : totalVenda > 0 && ent >= totalVenda ? "A entrada tem que ser menor que o total (para receber tudo, use Recebi agora)." : null;
  // As parcelas dividem só o que falta depois da entrada.
  const total = entradaErro ? totalVenda : totalVenda - (ent ?? 0);
  // Mudou a regra (intervalo, nº de vezes, data…)? As mudanças à mão deixam de valer.
  const m = (n: Partial<RegraPlano>) => mudar({ ...regra, ...n, ajustes: [] });
  const ajustar = (i: number, campo: "valor" | "vencimento", valor: string) => {
    const a = [...(regra.ajustes ?? [])];
    a[i] = { ...a[i], [campo]: valor };
    mudar({ ...regra, ajustes: a });
  };
  const mexeu = (regra.ajustes ?? []).some(Boolean);
  const { parcelas, erro } = parcelasDaRegra(regra, total);
  const cada = INTERVALOS.find((i) => i.id === regra.intervalo)!.cada;

  return (
    <div className="space-y-2 rounded-lg border border-orange-500/25 bg-orange-500/5 p-2.5">
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-bg p-1 text-sm">
        {(["data", "parcelado"] as const).map((t) => (
          <button key={t} type="button" onClick={() => m({ tipo: t })} className={cn("rounded-md py-1.5", regra.tipo === t ? "bg-hover font-medium text-fg" : "text-muted")}>
            {t === "data" ? "Paga tudo numa data" : "Paga aos poucos"}
          </button>
        ))}
      </div>

      {comEntrada && (
        <div className="space-y-1.5 rounded-lg border border-line bg-bg/60 p-2">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted">Entrada (ele já paga agora)</span>
            <div className="flex flex-wrap gap-1">
              {PORCENTAGENS.map((pct) => {
                const v = Math.round((totalVenda * pct) / 100);
                const ativo = ent === v && v > 0;
                return (
                  <button
                    key={pct}
                    type="button"
                    disabled={totalVenda <= 0}
                    onClick={() => m({ entrada: ativo ? "" : (v / 100).toFixed(2).replace(".", ",") })}
                    className={cn(BOTAO, "border px-2 py-1 disabled:opacity-40", ativo ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted")}
                  >
                    {pct}%
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <input
              inputMode="decimal"
              value={regra.entrada ?? ""}
              onChange={(e) => m({ entrada: e.target.value })}
              placeholder="0,00 (sem entrada)"
              aria-label="Valor da entrada"
              className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm tabular-nums"
            />
            <select
              value={regra.entradaForma ?? "pix"}
              onChange={(e) => mudar({ ...regra, entradaForma: e.target.value as FormaEntrada })}
              aria-label="Como pagou a entrada"
              className="rounded-lg border border-line bg-bg px-2 py-2 text-sm"
            >
              {FORMAS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </select>
          </div>
          {entradaErro ? (
            <p className="text-xs text-red-300">{entradaErro}</p>
          ) : ent && ent > 0 ? (
            <p className="text-xs text-muted">
              Entrada <b className="text-emerald-300">{formatBRL(ent)}</b> · fica devendo <b className="text-orange-200">{formatBRL(total)}</b>
              {totalVenda > 0 && <> ({Math.round((ent * 100) / totalVenda)}% de entrada)</>}
            </p>
          ) : null}
        </div>
      )}

      {regra.tipo === "data" ? (
        <label className="block space-y-1 text-[11px] text-muted">
          {ent && ent > 0 && !entradaErro ? `Paga o resto (${formatBRL(total)}) em` : "Combinou pagar em"}
          <input type="date" min={hojeISO()} value={regra.data} onChange={(e) => m({ data: e.target.value })} className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-fg" />
        </label>
      ) : (
        <>
          <div className="flex flex-wrap gap-1">
            {INTERVALOS.map((i) => (
              <button key={i.id} type="button" onClick={() => m({ intervalo: i.id })} className={cn(BOTAO, "border", regra.intervalo === i.id ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted")}>
                {i.nome}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <div className="flex gap-1 text-[11px]">
                {(["valor", "vezes"] as const).map((d) => (
                  <button key={d} type="button" onClick={() => m({ dividir: d })} className={cn("rounded px-1.5 py-0.5", regra.dividir === d ? "bg-hover text-fg" : "text-muted")}>
                    {d === "valor" ? `R$ por ${cada}` : "Nº de vezes"}
                  </button>
                ))}
              </div>
              {regra.dividir === "valor" ? (
                <input inputMode="decimal" value={regra.porVez} onChange={(e) => m({ porVez: e.target.value })} placeholder="100,00" aria-label={`Valor por ${cada}`} className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm tabular-nums" />
              ) : (
                <input type="number" min={1} max={120} value={regra.vezes} onChange={(e) => m({ vezes: e.target.value })} aria-label="Número de parcelas" className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm tabular-nums" />
              )}
            </div>
            <label className="space-y-1 text-[11px] text-muted">
              1ª parcela em
              <input type="date" min={hojeISO()} value={regra.data} onChange={(e) => m({ data: e.target.value })} className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-fg" />
            </label>
          </div>
          {erro && <p className="text-xs text-red-300">{erro}</p>}
          {parcelas.length > 0 && (
            <div className="text-xs">
              <p className="mb-1 text-muted">
                {parcelas.length} parcela{parcelas.length > 1 ? "s" : ""} · última em {formatData(parcelas.at(-1)!.vencimento)}
              </p>
              <ol className="max-h-56 space-y-1 overflow-y-auto pr-1">
                {parcelas.map((p, i) => {
                  const ultima = i === parcelas.length - 1;
                  return (
                    <li key={p.numero} className="grid grid-cols-[1.75rem_1fr_1fr] items-center gap-1.5 tabular-nums">
                      <span className="text-faint">{p.numero}ª</span>
                      <input
                        type="date"
                        value={regra.ajustes?.[i]?.vencimento ?? p.vencimento}
                        onChange={(e) => ajustar(i, "vencimento", e.target.value)}
                        aria-label={`Data da ${p.numero}ª parcela`}
                        className="w-full rounded-md border border-line bg-bg px-1.5 py-1 text-xs text-fg"
                      />
                      {ultima && parcelas.length > 1 ? (
                        <span className="px-1.5 text-right" title="A última fecha o total sozinha">
                          {formatBRL(p.valorCents)}
                        </span>
                      ) : (
                        <input
                          inputMode="decimal"
                          value={regra.ajustes?.[i]?.valor ?? (p.valorCents / 100).toFixed(2).replace(".", ",")}
                          onChange={(e) => ajustar(i, "valor", e.target.value)}
                          aria-label={`Valor da ${p.numero}ª parcela`}
                          className="w-full rounded-md border border-line bg-bg px-1.5 py-1 text-right text-xs"
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
              <p className="mt-1 text-[11px] text-faint">
                Dá para mudar a data e o valor de cada parcela; a última fecha o total sozinha.
                {mexeu && (
                  <>
                    {" "}
                    <button type="button" onClick={() => mudar({ ...regra, ajustes: [] })} className="underline">
                      voltar ao automático
                    </button>
                  </>
                )}
              </p>
            </div>
          )}
          <p className="text-[11px] text-faint">Ele pode pagar qualquer valor quando quiser: o pagamento abate da parcela mais antiga.</p>
        </>
      )}
    </div>
  );
}
