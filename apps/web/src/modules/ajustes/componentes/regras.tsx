"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { REGRAS_PADRAO, type RegrasVenda } from "@ct/core";
import { cn } from "@/lib/cn";
import { salvarRegras } from "../acoes";
import { LinhaAjuste } from "./controles";

const pct = (bps: number) => String(bps / 100).replace(".", ",");
const bpsDe = (t: string) => Math.round(Number(t.replace(",", ".")) * 100);

function CampoPct({ valor, onMudar, rotulo }: { valor: number; onMudar: (bps: number) => void; rotulo: string }) {
  const [t, setT] = useState(pct(valor));
  return (
    <span className="inline-flex items-center gap-1">
      <input
        aria-label={rotulo}
        inputMode="decimal"
        value={t}
        onChange={(e) => setT(e.target.value)}
        onBlur={() => {
          const b = bpsDe(t);
          if (Number.isFinite(b) && b >= 0 && b <= 10000) onMudar(b);
          else setT(pct(valor));
        }}
        className="w-16 rounded-lg border border-line bg-bg px-2 py-1.5 text-right text-sm tabular-nums"
      />
      <span className="text-xs text-muted">%</span>
    </span>
  );
}

/** Regras gerais: brinde, bônus de indicação e margens padrão. Promoções ficam em /promocoes. */
export function AjustesRegras({ inicial }: { inicial: RegrasVenda }) {
  const [r, setR] = useState(inicial);
  const [, iniciar] = useTransition();
  const mudou = JSON.stringify(r) !== JSON.stringify(inicial);

  function mudar(n: Partial<RegrasVenda>) {
    setR((x) => ({ ...x, ...n }));
  }
  function salvar() {
    iniciar(async () => {
      const x = await salvarRegras(r);
      if ("erro" in x) toast.error(x.erro);
      else toast.success("Regras de venda salvas.");
    });
  }

  return (
    <div className="divide-y divide-line">
      <LinhaAjuste
        titulo="Promoções automáticas"
        descricao="Descontos por produto, categoria, pedido ou frete, com agenda, público e limites (no estilo do Shopify)."
      >
        <Link href="/promocoes" className="rounded-lg border border-line px-4 py-2 text-sm font-semibold hover:bg-hover">
          Abrir promoções
        </Link>
      </LinhaAjuste>
      <LinhaAjuste titulo="Brinde do mês" descricao="Em qual compra do mês o cliente ganha brinde. 0 desliga o brinde.">
        <span className="inline-flex items-center gap-1 text-sm">
          na
          <input
            aria-label="Brinde na compra número"
            type="number"
            min={0}
            max={31}
            value={r.brindeNaCompra}
            onChange={(e) => mudar({ brindeNaCompra: Math.max(0, Math.min(31, Math.round(Number(e.target.value) || 0))) })}
            className="w-16 rounded-lg border border-line bg-bg px-2 py-1.5 text-right tabular-nums"
          />
          ª compra
        </span>
      </LinhaAjuste>
      <LinhaAjuste titulo="Bônus de indicação por posição" descricao="Desconto de quem está no top 3 do ranking de indicações (1º, 2º, 3º).">
        <span className="flex gap-2">
          {r.bonusPosicaoBps.map((b, i) => (
            <CampoPct key={i} rotulo={`${i + 1}º lugar`} valor={b} onMudar={(v) => mudar({ bonusPosicaoBps: r.bonusPosicaoBps.map((x, k) => (k === i ? v : x)) })} />
          ))}
        </span>
      </LinhaAjuste>
      <LinhaAjuste titulo="Bônus por semanas seguidas no top 3" descricao="Soma ao da posição: 1ª, 2ª, 3ª e 4ª semana seguida no mês.">
        <span className="flex flex-wrap gap-2">
          {r.bonusSemanaBps.map((b, i) => (
            <CampoPct key={i} rotulo={`${i + 1}ª semana`} valor={b} onMudar={(v) => mudar({ bonusSemanaBps: r.bonusSemanaBps.map((x, k) => (k === i ? v : x)) })} />
          ))}
        </span>
      </LinhaAjuste>
      <LinhaAjuste titulo="Indicado conta como ativo" descricao="Quem foi indicado só conta no ranking se comprou nos últimos dias.">
        <span className="inline-flex items-center gap-1 text-sm">
          <input
            aria-label="Dias para contar como ativo"
            type="number"
            min={1}
            max={365}
            value={r.diasIndicadoAtivo}
            onChange={(e) => mudar({ diasIndicadoAtivo: Math.max(1, Math.min(365, Math.round(Number(e.target.value) || 1))) })}
            className="w-20 rounded-lg border border-line bg-bg px-2 py-1.5 text-right tabular-nums"
          />
          dias
        </span>
      </LinhaAjuste>
      <LinhaAjuste titulo="Margem padrão do colaborador" descricao="Colaborador compra pelo custo real + esta margem (quando a pessoa não tem a dela).">
        <CampoPct rotulo="Margem do colaborador" valor={r.margemColaboradorBps} onMudar={(v) => mudar({ margemColaboradorBps: v })} />
      </LinhaAjuste>
      <LinhaAjuste titulo="Margem padrão do entregador" descricao="Pagamento em produto ao entregador: custo real + esta margem.">
        <CampoPct rotulo="Margem do entregador" valor={r.margemEntregadorBps} onMudar={(v) => mudar({ margemEntregadorBps: v })} />
      </LinhaAjuste>
      <div className="flex flex-wrap items-center justify-end gap-2 pt-3">
        <button type="button" onClick={() => setR(REGRAS_PADRAO)} className="text-xs text-muted underline hover:text-fg">
          Voltar ao padrão
        </button>
        <button type="button" onClick={salvar} disabled={!mudou} className={cn("rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black", !mudou && "opacity-40")}>
          Salvar regras
        </button>
      </div>
    </div>
  );
}
