"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Apple } from "lucide-react";
import { preencherSacolao } from "../acoes";

/** Só aparece numa sessão de teste vazia: enche com o sacolão de exemplo (leva uns segundos). */
export function BotaoSacolao() {
  const [pendente, iniciar] = useTransition();
  const [confirmando, setConfirmando] = useState(false);

  if (!confirmando)
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className="inline-flex items-center gap-1.5 rounded-md border border-black/25 bg-black/15 px-3 py-1.5 text-sm font-semibold text-black hover:bg-black/25"
      >
        <Apple size={15} /> Preencher com um sacolão de exemplo
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm text-black">
      {pendente ? "Montando o sacolão (uns 20 segundos)…" : "45 produtos, 15 pessoas e um mês de vendas nesta sessão. Continuar?"}
      {!pendente && (
        <>
          <button
            type="button"
            onClick={() =>
              iniciar(async () => {
                const r = await preencherSacolao();
                if ("erro" in r) {
                  toast.error(r.erro);
                  setConfirmando(false);
                } else toast.success(`Pronto: ${r.produtos} produtos e ${r.vendas} vendas.`);
              })
            }
            className="rounded-md bg-black px-3 py-1.5 font-semibold text-white"
          >
            Sim, preencher
          </button>
          <button type="button" onClick={() => setConfirmando(false)} className="rounded-md px-2 py-1.5 font-medium underline">
            Cancelar
          </button>
        </>
      )}
    </span>
  );
}
