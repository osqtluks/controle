"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Campo, Erro, Input } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { hojeISO } from "@/lib/datas";
import { centsParaTexto } from "@/modules/produtos/componentes/campos-preco";
import { corrigirPagamento, desfazerCorrecaoPagamento } from "../acoes";
import { FORMAS, type Forma, type Pagamento } from "../tipos";

/** Corrigir pagamento lançado errado (valor, data, forma, obs). Por baixo: estorno + pagamento novo, tudo no histórico. */
export function CorrigirPagamento({ p }: { p: Pagamento }) {
  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState(centsParaTexto(p.valor_cents));
  const [data, setData] = useState(p.data);
  const [forma, setForma] = useState<Forma>(p.forma);
  const [obs, setObs] = useState(p.observacao ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  if (p.estornado_em) return null;

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const r = await corrigirPagamento(p.id, { valor, data, forma, obs });
      if ("erro" in r) return setErro(r.erro);
      setAberto(false);
      toast.success("Pagamento corrigido.", {
        duration: 10_000,
        action: { label: "Desfazer", onClick: () => void desfazerCorrecaoPagamento(r.id, p.id).then((x) => "erro" in x && toast.error(x.erro)) },
      });
    });
  }

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
        <Pencil size={12} /> Corrigir
      </button>
      {aberto && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={() => setAberto(false)}>
          <div className="w-full max-w-sm space-y-3 rounded-xl border border-line bg-panel p-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-semibold">Corrigir pagamento</h2>
            <div className="grid grid-cols-2 gap-2">
              <Campo rotulo="Valor (R$)">
                <Input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
              </Campo>
              <Campo rotulo="Data">
                <Input type="date" max={hojeISO()} value={data} onChange={(e) => setData(e.target.value)} />
              </Campo>
            </div>
            <div className="flex flex-wrap gap-1">
              {(Object.keys(FORMAS) as Forma[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setForma(f)}
                  className={cn("rounded-md border px-2.5 py-1 text-xs", forma === f ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted")}
                >
                  {FORMAS[f]}
                </button>
              ))}
            </div>
            <Campo rotulo="Observação">
              <Input value={obs} onChange={(e) => setObs(e.target.value)} />
            </Campo>
            <p className="text-[11px] text-faint">O pagamento antigo fica estornado no histórico e o certo entra no lugar.</p>
            <Erro>{erro}</Erro>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAberto(false)} className="rounded-lg px-3 py-2 text-sm text-muted">
                Cancelar
              </button>
              <button type="button" onClick={salvar} disabled={pendente} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-60">
                {pendente ? "Salvando…" : "Salvar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
