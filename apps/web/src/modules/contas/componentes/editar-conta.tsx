"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Campo, Input, Textarea } from "@/components/ui/form";
import { hojeISO } from "@/lib/datas";
import { editarConta } from "../acoes";
import { SeletorPanico } from "./seletor-panico";

/** Editar descrição, observações e a data do negócio (ex.: fiado de 14 dias atrás registrado hoje). */
export function EditarConta({
  contaId,
  descricao,
  observacoes,
  dataNegocio,
  registradaEm,
  panico = true,
  emPanico = false,
}: {
  contaId: string;
  descricao: string;
  observacoes: string | null;
  dataNegocio: string | null;
  registradaEm: string;
  panico?: boolean;
  /** Modo pânico: o seletor nem aparece (e a marca não muda). */
  emPanico?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [d, setD] = useState(descricao);
  const [o, setO] = useState(observacoes ?? "");
  const [n, setN] = useState(dataNegocio ?? registradaEm);
  const [pn, setPn] = useState(panico);
  const [pendente, iniciar] = useTransition();

  function salvar() {
    iniciar(async () => {
      const r = await editarConta(contaId, { descricao: d, observacoes: o, data_negocio: n === registradaEm && !dataNegocio ? "" : n, panico: emPanico ? undefined : pn });
      if ("erro" in r) return void toast.error(r.erro);
      setAberto(false);
      toast.success("Conta atualizada (fica no histórico).", {
        duration: 10_000,
        action: {
          label: "Desfazer",
          onClick: () =>
            void editarConta(contaId, { descricao, observacoes: observacoes ?? "", data_negocio: dataNegocio ?? "", panico: emPanico ? undefined : panico }).then(
              (x) => "erro" in x && toast.error(x.erro),
            ),
        },
      });
    });
  }

  if (!aberto)
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-fg"
      >
        <Pencil size={14} /> Editar
      </button>
    );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={() => setAberto(false)}>
      <div data-rascunho="editar-conta" className="w-full max-w-md space-y-3 rounded-xl border border-line bg-panel p-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-semibold">Editar conta</h2>
        <Campo rotulo="Descrição *">
          <Input value={d} maxLength={200} onChange={(e) => setD(e.target.value)} />
        </Campo>
        <Campo rotulo="Quando foi o negócio" dica="A idade da dívida conta a partir daqui.">
          <Input type="date" max={hojeISO()} value={n} onChange={(e) => setN(e.target.value)} />
        </Campo>
        <Campo rotulo="Observações">
          <Textarea rows={3} value={o} onChange={(e) => setO(e.target.value)} />
        </Campo>
        {!emPanico && (
          <Campo rotulo="Modo pânico">
            <SeletorPanico valor={pn} mudar={setPn} />
          </Campo>
        )}
        <p className="text-[11px] text-faint">Valores e vencimentos: use Remarcar nas parcelas e Registrar pagamento.</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setAberto(false)} className="rounded-lg px-3 py-2 text-sm text-muted">
            Cancelar
          </button>
          <button
            type="button"
            onClick={salvar}
            disabled={pendente || !d.trim()}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-60"
          >
            {pendente ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}
