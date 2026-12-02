"use client";

import { formatBRL, gerarParcelas, gerarParcelasPorValor, parseBRL, type Intervalo, type ParcelaPlano } from "@ct/core";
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
      return { parcelas: gerarParcelasPorValor(total, v, r.data, r.intervalo) };
    }
    const n = Number(r.vezes);
    if (!Number.isInteger(n) || n < 1) return { parcelas: [] };
    return { parcelas: gerarParcelas(total, n, r.data, r.intervalo) };
  } catch (e) {
    return { parcelas: [], erro: (e as Error).message };
  }
}

/** O que vai para o servidor (o banco remonta as parcelas com o total real). */
export function regraParaEnvio(r: RegraPlano): { intervalo: Intervalo; primeiro: string; vezes?: number; por_vez_cents?: number } | null {
  if (r.tipo !== "parcelado" || !r.data) return null;
  if (r.dividir === "valor") {
    const v = parseBRL(r.porVez);
    return v && v > 0 ? { intervalo: r.intervalo, primeiro: r.data, por_vez_cents: v } : null;
  }
  const n = Number(r.vezes);
  return Number.isInteger(n) && n >= 1 ? { intervalo: r.intervalo, primeiro: r.data, vezes: n } : null;
}

const BOTAO = "rounded-md px-2.5 py-1.5 text-xs";

export function PlanoPagamento({ regra, mudar, total }: { regra: RegraPlano; mudar: (r: RegraPlano) => void; total: number }) {
  const m = (n: Partial<RegraPlano>) => mudar({ ...regra, ...n });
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

      {regra.tipo === "data" ? (
        <label className="block space-y-1 text-[11px] text-muted">
          Combinou pagar em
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
              <ol className="max-h-32 space-y-0.5 overflow-y-auto pr-1">
                {parcelas.map((p) => (
                  <li key={p.numero} className="flex justify-between tabular-nums">
                    <span className="text-faint">
                      {p.numero}ª · {formatData(p.vencimento)}
                    </span>
                    <span>{formatBRL(p.valorCents)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <p className="text-[11px] text-faint">Ele pode pagar qualquer valor quando quiser: o pagamento abate da parcela mais antiga.</p>
        </>
      )}
    </div>
  );
}
