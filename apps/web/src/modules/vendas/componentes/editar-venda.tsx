"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PenLine, Pencil, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Campo, Input, Textarea } from "@/components/ui/form";
import { hojeISO } from "@/lib/datas";
import { desfazerCorrecaoVenda, editarVenda } from "../acoes";

/** Editar data e observações da venda (o resto é por "Corrigir venda"). */
export function EditarVenda({ id, data, observacoes }: { id: string; data: string; observacoes: string | null }) {
  const diaOriginal = hojeISO(new Date(data));
  const [aberto, setAberto] = useState(false);
  const [dia, setDia] = useState(diaOriginal);
  const [obs, setObs] = useState(observacoes ?? "");
  const [pendente, iniciar] = useTransition();

  function salvar() {
    iniciar(async () => {
      const r = await editarVenda(id, { data: dia, obs });
      if ("erro" in r) return void toast.error(r.erro);
      setAberto(false);
      toast.success("Venda atualizada (fica no histórico).", {
        duration: 10_000,
        action: {
          label: "Desfazer",
          onClick: () => void editarVenda(id, { data: diaOriginal, obs: observacoes ?? "" }).then((x) => "erro" in x && toast.error(x.erro)),
        },
      });
    });
  }

  if (!aberto)
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2.5 text-sm text-muted hover:text-fg"
      >
        <Pencil size={15} /> Editar
      </button>
    );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={() => setAberto(false)}>
      <div data-rascunho="editar-venda" className="w-full max-w-md space-y-3 rounded-xl border border-line bg-panel p-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-semibold">Editar venda</h2>
        <Campo rotulo="Quando foi a venda" dica="Se for fiado, a idade da dívida acompanha.">
          <Input type="date" max={hojeISO()} value={dia} onChange={(e) => setDia(e.target.value)} />
        </Campo>
        <Campo rotulo="Observações">
          <Textarea rows={3} value={obs} onChange={(e) => setObs(e.target.value)} />
        </Campo>
        <p className="text-[11px] text-faint">
          Produtos, quantidades, descontos ou forma de pagamento: use <b>Corrigir venda</b>.
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setAberto(false)} className="rounded-lg px-3 py-2 text-sm text-muted">
            Cancelar
          </button>
          <button
            type="button"
            onClick={salvar}
            disabled={pendente}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-60"
          >
            {pendente ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function LinkCorrigirVenda({ id }: { id: string }) {
  return (
    <Link
      href={`/vendas/nova?corrigir=${id}`}
      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2.5 text-sm text-muted hover:text-fg"
    >
      <PenLine size={15} /> Corrigir venda
    </Link>
  );
}

/** Na venda que corrigiu outra: desfazer (esta é cancelada e a antiga volta, com os pagamentos dela). */
export function DesfazerCorrecao({ id, numeroAntiga }: { id: string; numeroAntiga: number }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <button
      type="button"
      disabled={pendente}
      onClick={() => {
        if (!confirm(`Desfazer a correção?\n\nEsta venda é cancelada e a venda #${numeroAntiga} volta como era (com os pagamentos dela).`)) return;
        iniciar(async () => {
          const r = await desfazerCorrecaoVenda(id);
          if ("erro" in r) return void toast.error(r.erro);
          toast.success(`Correção desfeita: a venda #${numeroAntiga} voltou.`);
          router.push(`/vendas/${r.id}`);
        });
      }}
      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-fg disabled:opacity-60"
    >
      <Undo2 size={14} /> Desfazer correção
    </button>
  );
}
