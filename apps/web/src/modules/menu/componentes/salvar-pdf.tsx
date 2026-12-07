"use client";

import { useState } from "react";
import { Check, Copy, Download, Eye, EyeOff, FileLock2, RefreshCw, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { forcaSenha, gerarSenha, SENHA_MINIMA, senhaAceitavel } from "@ct/core";
import { cn } from "@/lib/cn";
import { carregar } from "@/lib/carregar";

const CORES = ["bg-red-500", "bg-orange-500", "bg-yellow-400", "bg-lime-400", "bg-emerald-500"];
const aleatorio = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** Nome padrão: um caractere invisível (U+206C), igual ao arquivo de exemplo; nome neutro, sem extensão. */
export const NOME_INVISIVEL = String.fromCharCode(0x206c);
/** Caracteres de formatação invisíveis (Cf), que o navegador troca por "_" quando o site sugere o nome. */
const TEM_INVISIVEL = /\p{Cf}/u;

type Destino = { createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }> };
type JanelaSalvar = (o: { suggestedName?: string }) => Promise<Destino>;

/**
 * Abre a janela "Salvar como" (Chrome/Edge no computador), sem filtro de tipo ("Todos os arquivos").
 * PRECISA ser chamada logo no clique: depois de alguns segundos o navegador recusa ("user gesture").
 * Retorna null se o navegador não tem a janela; "cancelou" se a pessoa fechou.
 */
async function escolherDestino(nome: string): Promise<Destino | null | "cancelou"> {
  const salvarComo = (window as unknown as { showSaveFilePicker?: JanelaSalvar }).showSaveFilePicker;
  if (!salvarComo) return null;
  try {
    return await salvarComo({ suggestedName: nome });
  } catch (e) {
    if ((e as Error).name === "AbortError") return "cancelou";
    toast.warning(`A janela de salvar recusou (${(e as Error).message}). Vou baixar do jeito comum.`);
    return null;
  }
}

/** Download comum (celular, Firefox, Safari): o navegador pode acrescentar ".pdf" por conta própria. */
function baixar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Altura máxima de página no PDF (200 polegadas = 14400 pt). */
const PAGINA_MAX = 14400;

/**
 * Monta um PDF de uma página só (o cardápio inteiriço) a partir de um JPG e protege com senha.
 * AES-256 (/V 5 /R 6, ISO 32000-2): o mais forte que o formato PDF tem.
 * A senha do dono é aleatória e descartada: quem abre com a senha não consegue tirar a proteção.
 */
async function montarPdf(jpg: ArrayBuffer, senha: string, titulo: string): Promise<Uint8Array> {
  const { PDFDocument } = await carregar(() => import("@cantoo/pdf-lib"));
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
  capturarJpg,
  onFechar,
}: {
  titulo: string;
  capturarJpg: () => Promise<ArrayBuffer>;
  onFechar: () => void;
}) {
  const [senha, setSenha] = useState("");
  const [nome, setNome] = useState(NOME_INVISIVEL);
  /** "Salvar como" do PC (Chrome/Edge). Sem ela (celular, Safari, Firefox), sem extensão vira .bin e não abre. */
  const [temJanela] = useState(() => typeof window !== "undefined" && "showSaveFilePicker" in window);
  const [semExtensao, setSemExtensao] = useState(temJanela);
  const [ver, setVer] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  /** PDF já gerado, esperando o toque em Compartilhar/Baixar (celular: o compartilhar precisa de um toque novo). */
  const [pronto, setPronto] = useState<File | null>(null);
  const f = forcaSenha(senha);

  async function compartilhar() {
    if (!pronto) return;
    try {
      await navigator.share({ files: [pronto], title: titulo });
      setPronto(null);
      setSenha("");
      onFechar();
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error(`Não deu para compartilhar (${(e as Error).message}). Use Baixar.`);
    }
  }

  function baixarPronto() {
    if (!pronto) return;
    baixar(pronto, pronto.name);
    toast.info("Foi para Downloads (o nome pode aparecer como “_.pdf”). Renomeie colando o nome copiado.", { duration: 15_000 });
    setPronto(null);
    setSenha("");
    onFechar();
  }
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
    const base = nome.replace(/[\\/:*?"<>|]/g, "").replace(/\.pdf$/i, "") || NOME_INVISIVEL;
    // Com a janela "Salvar como" (Chrome/Edge no PC) dá para salvar sem extensão. Sem ela (celular),
    // o arquivo PRECISA ir como .pdf: sem extensão o Android chama de ".bin" e não abre.
    const nomeFinal = temJanela && semExtensao ? base : `${base}.pdf`;
    // O navegador troca caracteres invisíveis (categoria Cf, como U+206C) por "_" no nome que o SITE sugere,
    // mas respeita o que a pessoa cola. Então o nome certo vai para a área de transferência.
    if (TEM_INVISIVEL.test(nomeFinal)) {
      navigator.clipboard?.writeText(nomeFinal).catch(() => {});
      toast.info(
        temJanela
          ? "Nome invisível copiado. Na janela de salvar, apague o “_” e cole com Ctrl+V."
          : "Nome invisível + “.pdf” copiado. Para renomear, apague o nome e cole.",
        { duration: 12_000 },
      );
    }
    // Primeiro a janela (ainda dentro do clique); só depois gera o PDF, que leva alguns segundos.
    const destino = await escolherDestino(nomeFinal);
    if (destino === "cancelou") return;
    setGerando(true);
    try {
      const jpg = await capturarJpg();
      const bytes = await montarPdf(jpg, senha, titulo);
      if (!bytes.length) throw new Error("O PDF saiu vazio. Tente de novo.");
      // Sem extensão: tipo genérico, para o navegador não "corrigir" o nome com .pdf.
      const semExt = !nomeFinal.toLowerCase().endsWith(".pdf");
      const blob = new Blob([bytes as BlobPart], { type: semExt ? "application/octet-stream" : "application/pdf" });
      if (destino) {
        const w = await destino.createWritable();
        await w.write(blob);
        await w.close();
        toast.success("PDF protegido salvo. Guarde a senha: sem ela ninguém abre, nem você.");
        setSenha("");
        onFechar();
        return;
      }
      // Sem a janela (celular): oferece Compartilhar (WhatsApp, Drive, Arquivos...) ou Baixar.
      const arquivo = new File([blob], nomeFinal, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [arquivo] })) {
        setPronto(arquivo);
        toast.success("PDF pronto. Toque em Compartilhar ou Baixar.");
      } else {
        baixar(blob, nomeFinal);
        toast.info("O arquivo foi para Downloads (o nome pode aparecer como “_.pdf”). Renomeie colando o nome copiado.", { duration: 15_000 });
        setSenha("");
        onFechar();
      }
    } catch (err) {
      toast.error((err as Error).message || "Falha ao gerar o PDF.");
    } finally {
      setGerando(false);
    }
  }

  return (
    <form data-nao-exportar data-sem-rascunho onSubmit={gerar} className="space-y-3 rounded-xl border border-line bg-card p-3 text-sm">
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

      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            spellCheck={false}
            aria-label="Nome do arquivo"
            placeholder="Nome do arquivo"
            className="min-w-0 flex-1 rounded-lg border border-line bg-black/30 px-3 py-2 font-mono text-sm outline-none focus:border-accent/60"
          />
          <button
            type="button"
            onClick={() => setNome(NOME_INVISIVEL)}
            className="shrink-0 rounded-lg border border-line px-3 py-2 text-xs text-muted hover:text-fg"
            title="Volta ao nome invisível (caractere U+206C)"
          >
            Invisível
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>{nome === NOME_INVISIVEL ? (temJanela ? "Nome invisível. No Chrome: ao salvar, cole o nome (Ctrl+V) na janela." : "Nome invisível. Salva como .pdf (no celular precisa da extensão).") : nome ? `Arquivo: ${nome}${temJanela && semExtensao ? "" : ".pdf"}` : "Sem nome: usa o invisível."}</span>
          {temJanela && (
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={semExtensao} onChange={(e) => setSemExtensao(e.target.checked)} />
              Salvar sem extensão
            </label>
          )}
        </div>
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

      {pronto ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={compartilhar}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black"
          >
            <Share2 size={16} /> Compartilhar
          </button>
          <button type="button" onClick={baixarPronto} className="inline-flex items-center justify-center gap-2 rounded-lg border border-line px-4 py-2 text-sm text-muted hover:text-fg">
            <Download size={16} /> Baixar
          </button>
        </div>
      ) : (
        <button
          type="submit"
          disabled={!ok || gerando}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-40"
        >
          <FileLock2 size={16} /> {gerando ? "Gerando PDF…" : "Salvar PDF protegido"}
        </button>
      )}
    </form>
  );
}
