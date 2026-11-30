"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { consumirFifo, formatBps, formatBRL, formatGrams, parseGrams, precoCustoMais, type SaldoDeLote } from "@ct/core";
import { Campo, Erro, Input, Select } from "@/components/ui/form";
import { pagarEmProduto } from "../acoes";

interface Linha {
  chave: number;
  produto_id: string;
  quantidade: string;
}

/**
 * Pagar entregas em produto: cada produto sai pelo custo real (lotes mais antigos) + a margem
 * do entregador. O total abate a dívida; o que passar vira crédito dele.
 */
export function PagarEmProduto({
  entregador,
  bps,
  devendo,
  credito,
  produtos,
  lotes,
}: {
  entregador: { id: string; nome: string };
  bps: number;
  devendo: number;
  credito: number;
  produtos: { id: string; nome: string; estoque_dg: number }[];
  lotes: Record<string, SaldoDeLote[]>;
}) {
  const router = useRouter();
  const [linhas, setLinhas] = useState<Linha[]>([{ chave: 1, produto_id: "", quantidade: "" }]);
  const [seq, setSeq] = useState(2);
  const [obs, setObs] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  const calc = linhas.map((l) => {
    const dg = parseGrams(l.quantidade);
    const p = produtos.find((x) => x.id === l.produto_id);
    if (!p || !dg || dg <= 0) return null;
    if (dg > p.estoque_dg) return { erro: `Só tem ${formatGrams(p.estoque_dg)}`, custo: 0, valor: 0 };
    const custo = consumirFifo(lotes[p.id] ?? [], dg).reduce((s, x) => s + x.custoCents, 0);
    return { erro: null, custo, valor: precoCustoMais(custo, bps) };
  });
  const total = calc.reduce((s, c) => s + (c?.valor ?? 0), 0);
  const abate = Math.min(total, devendo);
  const sobra = total - abate;
  const ok = linhas.length > 0 && calc.every((c) => c && !c.erro);

  function concluir() {
    setErro(null);
    iniciar(async () => {
      const r = await pagarEmProduto(entregador.id, linhas.map((l) => ({ produto_id: l.produto_id, quantidade: l.quantidade })), obs);
      if ("erro" in r) return setErro(r.erro);
      toast.success(`Pago em produto: ${formatBRL(total)}${sobra > 0 ? ` (${formatBRL(sobra)} viraram crédito)` : ""}.`);
      router.push("/entregas");
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        {linhas.map((l, i) => {
          const c = calc[i];
          const usados = new Set(linhas.filter((x) => x.chave !== l.chave).map((x) => x.produto_id));
          return (
            <div key={l.chave} className="grid grid-cols-[1fr_110px_auto] items-end gap-2 rounded-xl border border-line bg-card p-3">
              <Campo rotulo="Produto">
                <Select value={l.produto_id} onChange={(e) => setLinhas((ls) => ls.map((x) => (x.chave === l.chave ? { ...x, produto_id: e.target.value } : x)))}>
                  <option value="">Escolha…</option>
                  {produtos
                    .filter((p) => !usados.has(p.id))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome} ({formatGrams(p.estoque_dg)})
                      </option>
                    ))}
                </Select>
              </Campo>
              <Campo rotulo="Gramas">
                <Input inputMode="decimal" value={l.quantidade} onChange={(e) => setLinhas((ls) => ls.map((x) => (x.chave === l.chave ? { ...x, quantidade: e.target.value } : x)))} />
              </Campo>
              <button type="button" onClick={() => setLinhas((ls) => ls.filter((x) => x.chave !== l.chave))} className="p-2 text-faint hover:text-red-400" aria-label="Tirar">
                <X size={16} />
              </button>
              {c && (
                <div className="col-span-3 text-xs">
                  {c.erro ? (
                    <span className="text-red-400">{c.erro}</span>
                  ) : (
                    <span className="text-muted">
                      Custo {formatBRL(c.custo)} + {formatBps(bps)} = <b className="text-fg">{formatBRL(c.valor)}</b>
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setLinhas((ls) => [...ls, { chave: seq, produto_id: "", quantidade: "" }]);
            setSeq((s) => s + 1);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-line px-3 py-2 text-sm text-muted hover:text-fg"
        >
          <Plus size={15} /> Outro produto
        </button>
        <Campo rotulo="Observação (opcional)">
          <Input value={obs} maxLength={200} onChange={(e) => setObs(e.target.value)} />
        </Campo>
      </div>

      <aside className="space-y-2 rounded-xl border border-line bg-card p-4 text-sm lg:sticky lg:top-6 lg:self-start">
        <div className="flex justify-between">
          <span className="text-muted">Devo a {entregador.nome}</span>
          <span className="tabular-nums text-orange-300">{formatBRL(devendo)}</span>
        </div>
        {credito > 0 && (
          <div className="flex justify-between text-xs">
            <span className="text-faint">Crédito que ele já tem</span>
            <span className="tabular-nums text-emerald-300">{formatBRL(credito)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-line/60 pt-2">
          <span>Valor em produto</span>
          <span className="font-semibold tabular-nums">{formatBRL(total)}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-faint">Abate da dívida</span>
          <span className="tabular-nums">{formatBRL(abate)}</span>
        </div>
        {sobra > 0 && (
          <div className="flex justify-between text-xs">
            <span className="text-faint">Sobra vira crédito</span>
            <span className="tabular-nums text-emerald-300">{formatBRL(sobra)}</span>
          </div>
        )}
        <div className="flex justify-between text-xs">
          <span className="text-faint">Fica devendo</span>
          <span className="tabular-nums">{formatBRL(devendo - abate)}</span>
        </div>
        <p className="text-[11px] text-faint">
          Sai do estoque como venda especial com lucro fixo de {formatBps(bps)} sobre o custo. Dá para cancelar depois, como qualquer venda.
        </p>
        <Erro>{erro}</Erro>
        <button
          type="button"
          onClick={concluir}
          disabled={!ok || pendente}
          className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black disabled:opacity-50"
        >
          {pendente ? "Concluindo…" : "Concluir pagamento"}
        </button>
      </aside>
    </div>
  );
}
