"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { QrCode, X } from "lucide-react";
import { codigoDoQr } from "../tipos";

/** Câmera do celular lendo o QR que aparece no PC. */
export function LerQr() {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-black sm:w-auto"
      >
        <QrCode size={18} /> Ler QR para liberar um aparelho
      </button>
      {aberto && <Camera fechar={() => setAberto(false)} />}
    </>
  );
}

function Camera({ fechar }: { fechar: () => void }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let quadro = 0;
    let parado = false;
    const tela = document.createElement("canvas");
    const ctx = tela.getContext("2d", { willReadFrequently: true });

    const ler = () => {
      if (parado) return;
      const v = video.current;
      if (v && ctx && v.readyState >= 2 && v.videoWidth) {
        const w = Math.min(640, v.videoWidth);
        const h = Math.round((v.videoHeight * w) / v.videoWidth);
        tela.width = w;
        tela.height = h;
        ctx.drawImage(v, 0, 0, w, h);
        const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
        const c = r ? codigoDoQr(r.data) : null;
        if (c) {
          parado = true;
          navigator.vibrate?.(60);
          router.push(`/aprovar?c=${c}`);
          return;
        }
        if (r) setErro("Esse QR não é do Controle.");
      }
      quadro = requestAnimationFrame(ler);
    };

    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
        quadro = requestAnimationFrame(ler);
      })
      .catch(() => setErro("Não consegui abrir a câmera. Permita o uso da câmera para este site nas configurações do navegador."));
    return () => {
      parado = true;
      cancelAnimationFrame(quadro);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [router]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="flex items-center justify-between p-4 text-sm text-white">
        <span>Aponte para o QR na tela do outro aparelho</span>
        <button type="button" onClick={fechar} aria-label="Fechar" className="p-1">
          <X size={22} />
        </button>
      </div>
      <div className="relative flex-1">
        <video ref={video} playsInline muted className="absolute inset-0 size-full object-cover" />
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="size-64 rounded-2xl border-4 border-white/80" />
        </div>
      </div>
      {erro && <p className="bg-red-600/90 p-3 text-center text-sm text-white">{erro}</p>}
    </div>
  );
}
