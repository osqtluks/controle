"use client";

import { useState, useTransition } from "react";
import { Moon } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/form";
import { salvarAvisos } from "../acoes";

/** Resumo do fim do dia por push: "fulano já te pagou?", entregas sem confirmar, lembretes de amanhã. */
export function ConfigResumo({ inicial }: { inicial: { resumo_ativo: boolean; resumo_hora: string } }) {
  const [ativo, setAtivo] = useState(inicial.resumo_ativo);
  const [hora, setHora] = useState(inicial.resumo_hora);
  const [, iniciar] = useTransition();
  const salvar = (a: boolean, h: string) =>
    iniciar(async () => {
      const r = await salvarAvisos({ resumo_ativo: a, resumo_hora: h });
      if ("erro" in r) toast.error(r.erro);
      else toast.success(a ? `Resumo do fim do dia às ${h}.` : "Resumo do fim do dia desligado.");
    });
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Moon size={15} className="text-violet-300" />
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={ativo}
          onChange={(e) => {
            setAtivo(e.target.checked);
            salvar(e.target.checked, hora);
          }}
        />
        Resumo do fim do dia às
      </label>
      <Input type="time" value={hora} disabled={!ativo} onChange={(e) => setHora(e.target.value)} onBlur={() => hora !== inicial.resumo_hora && salvar(ativo, hora)} className="w-28 py-1.5" />
      <span className="w-full text-[11px] text-faint">
        Push com quem te deve e venceu (“já te pagou?”), entregas sem confirmar e lembretes de amanhã. Só chega com os avisos ligados no aparelho.
      </span>
    </div>
  );
}
