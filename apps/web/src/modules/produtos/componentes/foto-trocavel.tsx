"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, ImageOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { comprimirImagem } from "@/lib/imagem";
import { trocarFoto, voltarFoto } from "../acoes";
import { RecortarFoto } from "./recortar-foto";

/**
 * Foto do produto: passando o mouse aparece "Trocar foto" (no celular, um botão de câmera no canto).
 * Funciona até dentro de um card que é link (não abre o produto ao clicar na foto).
 */
export function FotoTrocavel({
  produtoId,
  url,
  alt = "",
  className,
  icone = 20,
}: {
  produtoId: string;
  url: string | null;
  alt?: string;
  className?: string;
  icone?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  /** Foto escolhida, esperando a escolha no diálogo (original ou sem fundo). */
  const [escolhida, setEscolhida] = useState<File | null>(null);
  const [pendente, iniciar] = useTransition();
  const mostrada = preview ?? url;

  function abrir(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    input.current?.click();
  }

  function escolher(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) setEscolhida(f);
  }

  /** Sem fundo: envia o recorte como veio (WebP/PNG com transparência). Original: reduz para JPEG. */
  function enviar(f: Blob, semFundo: boolean) {
    setEscolhida(null);
    iniciar(async () => {
      try {
        const pequena = semFundo
          ? new File([f], f.type === "image/png" ? "foto.png" : "foto.webp", { type: f.type })
          : await comprimirImagem(f as File);
        setPreview(URL.createObjectURL(pequena));
        const fd = new FormData();
        fd.set("foto", pequena);
        const r = await trocarFoto(produtoId, fd);
        if ("erro" in r) {
          setPreview(null);
          return void toast.error(r.erro);
        }
        toast.success("Foto trocada.", {
          action: {
            label: "Desfazer",
            onClick: () => {
              setPreview(null);
              voltarFoto(produtoId, r.antigo).catch((x: Error) => toast.error(x.message));
            },
          },
        });
      } catch (x) {
        setPreview(null);
        toast.error((x as Error).message || "Não consegui trocar a foto.");
      }
    });
  }

  return (
    <div className={cn("group/foto relative shrink-0 overflow-hidden bg-hover", className)}>
      {mostrada ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária
        <img src={mostrada} alt={alt} className="size-full object-cover" />
      ) : (
        <div className="flex size-full items-center justify-center text-faint">
          <ImageOff size={icone} />
        </div>
      )}
      <button
        type="button"
        onClick={abrir}
        disabled={pendente}
        aria-label={mostrada ? "Trocar foto" : "Pôr foto"}
        className={cn(
          "absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/60 text-[11px] font-semibold text-white opacity-0 transition-opacity",
          "group-hover/foto:opacity-100 focus-visible:opacity-100",
          pendente && "opacity-100",
        )}
      >
        {pendente ? <Loader2 size={icone} className="animate-spin" /> : <Camera size={icone} />}
        <span className="px-1 text-center leading-tight">{pendente ? "Enviando…" : mostrada ? "Trocar foto" : "Pôr foto"}</span>
      </button>
      {/* Celular (sem mouse): botão sempre visível no canto */}
      <button
        type="button"
        onClick={abrir}
        aria-hidden
        tabIndex={-1}
        className="absolute bottom-1 right-1 hidden rounded-full bg-black/70 p-1 text-white [@media(hover:none)]:block"
      >
        <Camera size={12} />
      </button>
      <input ref={input} type="file" accept="image/*" className="sr-only" onChange={escolher} onClick={(e) => e.stopPropagation()} />
      {escolhida && <RecortarFoto arquivo={escolhida} onUsar={enviar} onCancelar={() => setEscolhida(null)} />}
    </div>
  );
}
