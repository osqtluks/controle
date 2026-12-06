"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { lerSituacao } from "../acoes";
import type { Situacao } from "../tipos";
import { SenhaRapida } from "./entrar";

/**
 * Pede a senha rápida por cima da tela (sem trancar o app). Sem senha rápida definida, libera direto.
 * `motivo` aparece em cima (ex.: "Para mostrar os números").
 */
export function DialogoSenha({ motivo, aoLiberar, aoFechar }: { motivo: string; aoLiberar: () => void; aoFechar: () => void }) {
  const [s, setS] = useState<Situacao | null | undefined>(undefined);
  const liberar = useRef(aoLiberar);
  useEffect(() => {
    liberar.current = aoLiberar;
  });
  useEffect(() => {
    let vivo = true;
    lerSituacao().then((x) => {
      if (!vivo) return;
      if (!x?.pin) liberar.current();
      else setS(x);
    });
    return () => {
      vivo = false;
    };
  }, []);

  if (!s) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={aoFechar}>
      <div className="relative w-full max-w-xs rounded-2xl border border-line bg-panel p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={aoFechar} aria-label="Fechar" className="absolute right-3 top-3 rounded p-1 text-muted hover:bg-hover">
          <X size={16} />
        </button>
        <p className="mb-3 pr-6 text-xs text-muted">{motivo}</p>
        <SenhaRapida s={s} aoAbrir={async () => aoLiberar()} />
      </div>
    </div>
  );
}
