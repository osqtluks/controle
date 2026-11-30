"use client";

import { useTransition } from "react";
import { BellOff, Check, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adiarLembrete, concluirLembrete, excluirLembrete, reabrirLembrete, recriarLembrete } from "../acoes";
import type { Lembrete } from "../tipos";

/** Concluir (com Desfazer), adiar aviso, editar e apagar (com Desfazer). */
export function AcoesLembrete({ l, editar }: { l: Lembrete; editar?: () => void }) {
  const [pendente, iniciar] = useTransition();

  const concluir = () =>
    iniciar(async () => {
      const r = await concluirLembrete(l.id);
      if ("erro" in r) return void toast.error(r.erro);
      toast.success(l.repetir === "nao" ? "Feito! ✔" : "Feito! Foi para a próxima data.", {
        action: { label: "Desfazer", onClick: () => reabrirLembrete(l.id).then((x) => "erro" in x && toast.error(x.erro)) },
      });
    });

  const adiar = () =>
    iniciar(async () => {
      const r = await adiarLembrete(l.id, 60);
      if ("erro" in r) toast.error(r.erro);
      else toast("Vou te avisar de novo em 1 hora.");
    });

  const apagar = () =>
    iniciar(async () => {
      const r = await excluirLembrete(l.id);
      if ("erro" in r) return void toast.error(r.erro);
      toast("Lembrete apagado.", {
        action: { label: "Desfazer", onClick: () => recriarLembrete(r).then((x) => "erro" in x && toast.error(x.erro)) },
      });
    });

  return (
    <span className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        onClick={concluir}
        disabled={pendente}
        title="Feito"
        className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30"
      >
        <Check size={13} /> Feito
      </button>
      <button type="button" onClick={adiar} disabled={pendente} title="Avisar de novo em 1 h" className="rounded-md p-1.5 text-muted hover:text-fg">
        <BellOff size={13} />
      </button>
      {editar && (
        <button type="button" onClick={editar} title="Editar" className="rounded-md p-1.5 text-muted hover:text-fg">
          <Pencil size={13} />
        </button>
      )}
      <button type="button" onClick={apagar} disabled={pendente} title="Apagar" className="rounded-md p-1.5 text-red-400/70 hover:text-red-400">
        <Trash2 size={13} />
      </button>
    </span>
  );
}
