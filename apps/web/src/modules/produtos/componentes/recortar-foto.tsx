"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Scissors, X } from "lucide-react";
import { carregar } from "@/lib/carregar";

/** Fundo xadrez (mostra onde ficou transparente). */
const XADREZ = "repeating-conic-gradient(#3a3f45 0% 25%, #2a2e33 0% 50%) 50% / 16px 16px";

type Estado = { tipo: "escolher" } | { tipo: "trabalhando"; texto: string; pct?: number } | { tipo: "pronto"; recorte: Blob } | { tipo: "erro"; msg: string };

/**
 * Diálogo que abre depois de escolher a foto: usar como está ou remover o fundo com IA
 * (o objeto fica com fundo transparente, ótimo para a "foto saltada" do cardápio).
 */
export function RecortarFoto({ arquivo, onUsar, onCancelar }: { arquivo: File; onUsar: (f: Blob, semFundo: boolean) => void; onCancelar: () => void }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "escolher" });
  // Prévia da original: data URL (não precisa liberar; um "revoke" no desmontar do modo estrito apagava a prévia).
  const [original, setOriginal] = useState<string | null>(null);
  const [recorteUrl, setRecorteUrl] = useState<string | null>(null);

  useEffect(() => {
    const leitor = new FileReader();
    leitor.onload = () => setOriginal(String(leitor.result));
    leitor.readAsDataURL(arquivo);
    return () => leitor.abort();
  }, [arquivo]);
  useEffect(() => () => void (recorteUrl && URL.revokeObjectURL(recorteUrl)), [recorteUrl]);

  async function remover() {
    setEstado({ tipo: "trabalhando", texto: "Preparando a IA…" });
    try {
      const { removerFundo } = await carregar(() => import("@/lib/recorte"));
      const r = await removerFundo(arquivo, (p) =>
        setEstado({ tipo: "trabalhando", texto: p.etapa === "baixando" ? "Baixando a IA (só na primeira vez)…" : "Recortando o objeto…", pct: p.pct }),
      );
      setRecorteUrl(URL.createObjectURL(r));
      setEstado({ tipo: "pronto", recorte: r });
    } catch (e) {
      setEstado({ tipo: "erro", msg: (e as Error).message || "Não consegui remover o fundo." });
    }
  }

  const trabalhando = estado.tipo === "trabalhando";

  // Portal no <body>: a foto pode estar dentro de um card que é link, e o diálogo não pode ficar "dentro" do link.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Foto do produto"
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !trabalhando) onCancelar();
      }}
    >
      <div className="w-full max-w-lg space-y-3 rounded-2xl border border-line bg-panel p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Foto do produto</h2>
          <button type="button" onClick={onCancelar} disabled={trabalhando} className="rounded p-1 text-muted hover:text-fg disabled:opacity-40" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <figure className="space-y-1">
            {/* eslint-disable-next-line @next/next/no-img-element -- prévia local */}
            <img src={original ?? undefined} alt="Original" className="aspect-square w-full rounded-xl bg-hover object-contain" />
            <figcaption className="text-center text-xs text-muted">Original</figcaption>
          </figure>
          <figure className="space-y-1">
            <div className="grid aspect-square w-full place-items-center overflow-hidden rounded-xl" style={{ background: XADREZ }}>
              {recorteUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- prévia local
                <img src={recorteUrl} alt="Sem fundo" className="size-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)]" />
              ) : trabalhando ? (
                <div className="flex flex-col items-center gap-2 px-3 text-center text-xs text-white">
                  <Loader2 className="animate-spin" />
                  {estado.texto}
                  {estado.pct !== undefined && <span className="font-semibold tabular-nums">{estado.pct}%</span>}
                </div>
              ) : (
                <Scissors className="text-white/40" />
              )}
            </div>
            <figcaption className="text-center text-xs text-muted">Sem fundo</figcaption>
          </figure>
        </div>

        {estado.tipo === "erro" && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-300">{estado.msg}</p>}
        <p className="text-xs text-faint">
          A IA (ormbg) roda aqui no aparelho: a foto não vai para nenhum servidor para recortar. Na primeira vez ela baixa uns 45 MB; depois fica guardada.
        </p>

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => onUsar(arquivo, false)} disabled={trabalhando} className="rounded-lg border border-line px-4 py-2 text-sm text-muted hover:text-fg disabled:opacity-40">
            Usar a original
          </button>
          {estado.tipo === "pronto" ? (
            <button type="button" onClick={() => onUsar(estado.recorte, true)} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black">
              Usar sem fundo
            </button>
          ) : (
            <button
              type="button"
              onClick={remover}
              disabled={trabalhando}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
            >
              <Scissors size={15} /> Remover fundo com IA
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
