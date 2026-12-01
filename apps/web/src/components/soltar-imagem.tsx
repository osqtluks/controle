"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";

const SELETOR = 'input[type="file"]:not([disabled])';

/** Campos de imagem que estão na tela agora (escondidos com sr-only contam; display:none não). */
function camposDeImagem(): HTMLInputElement[] {
  return [...document.querySelectorAll<HTMLInputElement>(SELETOR)].filter(
    (i) => (i.accept || "").includes("image") && i.getClientRects().length > 0 && !i.closest("[inert],[hidden]"),
  );
}

/** O campo mais perto de onde a imagem caiu; se não houver um "em volta", o primeiro da página. */
function campoPara(alvo: EventTarget | null, campos: HTMLInputElement[]): HTMLInputElement | undefined {
  for (let el = alvo instanceof Element ? alvo : null; el && el !== document.body; el = el.parentElement) {
    const achado = campos.find((c) => el!.contains(c));
    if (achado) return achado;
  }
  return campos[0];
}

function imagensDe(dt: DataTransfer | null): File[] {
  return [...(dt?.files ?? [])].filter((f) => f.type.startsWith("image/"));
}

function entregar(campo: HTMLInputElement, arquivos: File[]) {
  const dt = new DataTransfer();
  for (const f of campo.multiple ? arquivos : arquivos.slice(0, 1)) dt.items.add(f);
  campo.files = dt.files;
  campo.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * Arrastar e soltar (ou colar com Ctrl+V) uma imagem em qualquer página que tenha campo de foto:
 * a imagem vai para o campo mais próximo de onde foi solta, como se tivesse sido escolhida.
 */
export function SoltarImagem() {
  const [arrastando, setArrastando] = useState(false);
  const contador = useRef(0);

  useEffect(() => {
    const temArquivo = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");

    function entrou(e: DragEvent) {
      if (!temArquivo(e) || camposDeImagem().length === 0) return;
      contador.current++;
      setArrastando(true);
    }
    function saiu(e: DragEvent) {
      if (!temArquivo(e)) return;
      contador.current = Math.max(0, contador.current - 1);
      if (contador.current === 0) setArrastando(false);
    }
    function passando(e: DragEvent) {
      if (!temArquivo(e) || camposDeImagem().length === 0) return;
      e.preventDefault(); // sem isso o navegador abre a imagem numa aba
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    }
    function soltou(e: DragEvent) {
      contador.current = 0;
      setArrastando(false);
      if (!temArquivo(e)) return;
      const campos = camposDeImagem();
      if (campos.length === 0) return;
      e.preventDefault();
      const imgs = imagensDe(e.dataTransfer);
      if (imgs.length === 0) return;
      const campo = campoPara(e.target, campos);
      if (campo) entregar(campo, imgs);
    }
    function colou(e: ClipboardEvent) {
      const imgs = imagensDe(e.clipboardData);
      if (imgs.length === 0) return;
      const campos = camposDeImagem();
      if (campos.length === 0) return;
      e.preventDefault();
      const campo = campoPara(document.activeElement, campos);
      if (campo) entregar(campo, imgs);
    }

    window.addEventListener("dragenter", entrou);
    window.addEventListener("dragleave", saiu);
    window.addEventListener("dragover", passando);
    window.addEventListener("drop", soltou);
    window.addEventListener("paste", colou);
    return () => {
      window.removeEventListener("dragenter", entrou);
      window.removeEventListener("dragleave", saiu);
      window.removeEventListener("dragover", passando);
      window.removeEventListener("drop", soltou);
      window.removeEventListener("paste", colou);
    };
  }, []);

  if (!arrastando) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-6 backdrop-blur-[2px]">
      <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-accent bg-card/90 px-10 py-8 text-center">
        <ImagePlus size={32} className="text-accent" />
        <div className="font-semibold">Solte a imagem</div>
        <div className="text-xs text-muted">Ela vai para o campo de foto mais perto de onde você soltar.</div>
      </div>
    </div>
  );
}
