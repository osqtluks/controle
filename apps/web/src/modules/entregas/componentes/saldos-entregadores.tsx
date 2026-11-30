"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Package, Wallet } from "lucide-react";
import { toast } from "sonner";
import { formatBRL } from "@ct/core";
import { Input, Select } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { hojeISO } from "@/lib/datas";
import { pagarEntregador } from "../acoes";
import type { SaldoEntregador } from "../tipos";
import { Estrelas } from "./confirmar-entrega";

function PagarDinheiro({ s, fechar }: { s: SaldoEntregador; fechar: () => void }) {
  const [valor, setValor] = useState(s.devendo_cents ? (s.devendo_cents / 100).toFixed(2).replace(".", ",") : "");
  const [forma, setForma] = useState("pix");
  const [pendente, iniciar] = useTransition();
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <Input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className="w-28 py-1.5" placeholder="0,00" />
      <Select value={forma} onChange={(e) => setForma(e.target.value)} className="w-auto py-1.5">
        <option value="pix">Pix</option>
        <option value="dinheiro">Dinheiro</option>
        <option value="transferencia">Transferência</option>
        <option value="outro">Outro</option>
      </Select>
      <button
        type="button"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const r = await pagarEntregador(s.pessoa_id, valor, forma, hojeISO());
            if ("erro" in r) return void toast.error(r.erro);
            toast.success(`Pagamento a ${s.nome} registrado.`);
            fechar();
          })
        }
        className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-black disabled:opacity-50"
      >
        Pagar
      </button>
    </div>
  );
}

/** Quanto devo para cada entregador, crédito dele, nota média; pagar em dinheiro ou produto. */
export function SaldosEntregadores({ saldos }: { saldos: SaldoEntregador[] }) {
  const [pagando, setPagando] = useState<string | null>(null);
  if (!saldos.length)
    return (
      <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
        Nenhum entregador. Em <Link href="/pessoas" className="text-accent underline">Pessoas</Link>, edite alguém e marque “Entregador”.
      </p>
    );
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {saldos.map((s) => (
        <div key={s.pessoa_id} className={cn("rounded-xl border bg-card p-3", s.devendo_cents > 0 ? "border-orange-500/40" : "border-line")}>
          <div className="flex items-start justify-between gap-2">
            <Link href={`/pessoas/${s.pessoa_id}`} className="font-semibold hover:underline">
              {s.nome}
            </Link>
            {s.nota_media !== null && (
              <span className="flex items-center gap-1 text-xs text-muted">
                <Estrelas valor={Math.round(Number(s.nota_media))} tam={11} /> {Number(s.nota_media).toLocaleString("pt-BR")}
              </span>
            )}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-bg/60 p-1.5">
              <div className="text-[10px] text-faint">Devo</div>
              <div className={cn("text-sm font-semibold tabular-nums", s.devendo_cents > 0 && "text-orange-300")}>{formatBRL(s.devendo_cents)}</div>
            </div>
            <div className="rounded-lg bg-bg/60 p-1.5">
              <div className="text-[10px] text-faint">Crédito dele</div>
              <div className={cn("text-sm font-semibold tabular-nums", s.credito_cents > 0 && "text-emerald-300")}>{formatBRL(s.credito_cents)}</div>
            </div>
            <div className="rounded-lg bg-bg/60 p-1.5">
              <div className="text-[10px] text-faint">Entregas</div>
              <div className="text-sm font-semibold tabular-nums">{s.entregas_feitas}</div>
            </div>
          </div>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => setPagando(pagando === s.pessoa_id ? null : s.pessoa_id)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line px-2 py-1.5 text-xs hover:bg-hover"
            >
              <Wallet size={13} /> Pagar em dinheiro
            </button>
            <Link
              href={`/entregas/pagar/${s.pessoa_id}`}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-fuchsia-500/40 px-2 py-1.5 text-xs text-fuchsia-200 hover:bg-fuchsia-500/10"
            >
              <Package size={13} /> Pagar em produto
            </Link>
          </div>
          {pagando === s.pessoa_id && <PagarDinheiro s={s} fechar={() => setPagando(null)} />}
        </div>
      ))}
    </div>
  );
}
