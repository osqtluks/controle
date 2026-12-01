"use client";

import { useState } from "react";
import { Check, Copy, Eye, EyeOff, FileLock2, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { forcaSenha, gerarSenha, SENHA_MINIMA, senhaAceitavel } from "@ct/core";
import { cn } from "@/lib/cn";

const CORES = ["bg-red-500", "bg-orange-500", "bg-yellow-400", "bg-lime-400", "bg-emerald-500"];
const aleatorio = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** Altura máxima de página no PDF (200 polegadas = 14400 pt). */
const PAGINA_MAX = 14400;

/**
 * Monta um PDF de uma página só (o cardápio inteiriço) a partir de um JPG e protege com senha.
 * AES-256 (/V 5 /R 6, ISO 32000-2): o mais forte que o formato PDF tem.
 * A senha do dono é aleatória e descartada: quem abre com a senha não consegue tirar a proteção.
 */
async function montarPdf(jpg: ArrayBuffer, senha: string, titulo: string): Promise<Uint8Array> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle(titulo);
  doc.setCreator("Controle");
  doc.setProducer("Controle");
  const img = await doc.embedJpg(jpg);
  let largura = 595; // A4 de largura; altura acompanha a imagem
  let altura = (img.height * largura) / img.width;
  if (altura > PAGINA_MAX) {
    largura = (largura * PAGINA_MAX) / altura;
    altura = PAGINA_MAX;
  }
  const pagina = doc.addPage([largura, altura]);
  pagina.drawImage(img, { x: 0, y: 0, width: largura, height: altura });
  const dono = Array.from(aleatorio(32), (b) => b.toString(16).padStart(2, "0")).join("");
  doc.encrypt({
    algorithm: "AES-256",
    userPassword: senha,
    ownerPassword: dono,
    permissions: { printing: "highResolution", modifying: false, copying: false, annotating: false, fillingForms: false, contentAccessibility: true, documentAssembly: false },
  });
  return doc.save({ useObjectStreams: false });
}

export function SalvarPdf({
  titulo,
  nomeArquivo,
  capturarJpg,
  onFechar,
}: {
  titulo: string;
  nomeArquivo: string;
  capturarJpg: () => Promise<ArrayBuffer>;
  onFechar: () => void;
}) {
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const f = forcaSenha(senha);
  const ok = senhaAceitavel(senha);

  function sugerir() {
    setSenha(gerarSenha(20, aleatorio));
    setVer(true);
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(senha);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("Não consegui copiar.");
    }
  }

  async function gerar(e: React.FormEvent) {
    e.preventDefault();
    if (!ok) return;
    setGerando(true);
    try {
      const jpg = await capturarJpg();
      const bytes = await montarPdf(jpg, senha, titulo);
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nomeArquivo;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast.success("PDF protegido salvo. Guarde a senha: sem ela ninguém abre, nem você.");
      setSenha("");
      onFechar();
    } catch (err) {
      toast.error((err as Error).message || "Falha ao gerar o PDF.");
    } finally {
      setGerando(false);
    }
  }

  return (
    <form data-nao-exportar onSubmit={gerar} className="space-y-3 rounded-xl border border-line bg-card p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 font-semibold">
            <FileLock2 size={16} className="text-accent" /> PDF com senha
          </div>
          <p className="text-xs text-muted">Criptografia AES-256, a mais forte do PDF. A senha não fica salva em lugar nenhum.</p>
        </div>
        <button type="button" onClick={onFechar} className="rounded p-1 text-muted hover:text-fg" aria-label="Fechar">
          <X size={16} />
        </button>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            type={ver ? "text" : "password"}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="new-password"
            autoFocus
            spellCheck={false}
            placeholder={`Senha (mínimo ${SENHA_MINIMA} caracteres)`}
            aria-label="Senha do PDF"
            className="w-full rounded-lg border border-line bg-black/30 py-2 pl-3 pr-20 font-mono text-sm outline-none focus:border-accent/60"
          />
          <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
            {senha && (
              <button type="button" onClick={copiar} className="rounded p-1.5 text-muted hover:text-fg" title="Copiar senha" aria-label="Copiar senha">
                {copiado ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setVer((v) => !v)}
              className="rounded p-1.5 text-muted hover:text-fg"
              title={ver ? "Ocultar senha" : "Mostrar senha"}
              aria-label={ver ? "Ocultar senha" : "Mostrar senha"}
              aria-pressed={ver}
            >
              {ver ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <button type="button" onClick={sugerir} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-3 text-xs text-muted hover:text-fg" title="Gerar uma senha aleatória forte">
          <RefreshCw size={14} /> Gerar
        </button>
      </div>

      {senha && (
        <div className="space-y-1">
          <div className="flex gap-1" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className={cn("h-1.5 flex-1 rounded-full", i <= f.nivel ? CORES[f.nivel] : "bg-white/10")} />
            ))}
          </div>
          <div className="flex flex-wrap justify-between gap-x-3 text-xs">
            <span className={cn(f.nivel >= 3 ? "text-emerald-300" : f.nivel === 2 ? "text-yellow-300" : "text-orange-300")}>
              {f.rotulo} · ~{f.bits} bits
            </span>
            {f.dicas[0] && <span className="text-muted">{f.dicas[0]}</span>}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={!ok || gerando}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-40"
      >
        <FileLock2 size={16} /> {gerando ? "Gerando PDF…" : "Salvar PDF protegido"}
      </button>
    </form>
  );
}
