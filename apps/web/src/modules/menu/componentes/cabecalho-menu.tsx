"use client";

import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { varsDaCor } from "../cores";
import { ESCALA_ASSINATURA, ESTILO_APOIO, ESTILO_ASSINATURA, ESTILO_TITULO } from "../fontes";
import { COR_TEMA, FONTES_TITULO, LETRAS_ASSINATURA, type CabecalhoMenu, type PrefsMenu } from "../tipos";
import { EscolherCor } from "./escolher-cor";

/** Texto pintado com o degradê da cor (mesmas variáveis dos cards) e um brilho leve no fundo escuro. */
const PINTADO: CSSProperties = {
  backgroundImage: "linear-gradient(100deg, var(--c1), var(--c2) 55%, var(--c3))",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
  filter: "drop-shadow(0 0 18px var(--brilho))",
  // O degradê só pinta dentro da caixa: folga para acentos (Á, Ç) e letras à mão não sumirem.
  paddingBlock: "0.18em",
  marginBlock: "-0.18em",
  paddingInline: "0.08em",
  marginInline: "-0.08em",
};

/** Corpo do título conforme o tamanho do texto: cabe na largura sem quebrar palavra. */
function tamanhoTitulo(t: string, fonte: CabecalhoMenu["fonte"]): string {
  const maior = Math.max(5, ...t.split(/\s+/).map((p) => p.length));
  const largura = fonte === "cartaz" || fonte === "redonda" ? 1 : 0.8; // fontes largas ocupam mais
  return `min(${(30 / maior / largura).toFixed(2)}rem, ${(64 / maior / largura).toFixed(2)}cqw)`;
}

/** O cabeçalho que aparece no Menu (e na imagem/PDF). */
export function CabecalhoCartaz({ prefs }: { prefs: PrefsMenu }) {
  const c = prefs.cabecalho;
  const vars = varsDaCor(c.cor ?? COR_TEMA);

  if (c.estilo === "simples")
    return (
      <div className="text-center" style={vars}>
        <h2 className="text-3xl tracking-tight sm:text-4xl" style={{ ...ESTILO_TITULO[c.fonte], ...PINTADO }}>
          {prefs.titulo}
        </h2>
        {prefs.subtitulo && <p className="mt-1 whitespace-pre-line text-sm text-muted">{prefs.subtitulo}</p>}
      </div>
    );

  const assinatura: CSSProperties = c.corAssinatura
    ? { color: c.corAssinatura, filter: `drop-shadow(0 0 14px ${c.corAssinatura}66)` }
    : PINTADO;

  return (
    <div className="relative px-1 pb-1 pt-2 text-left [container-type:inline-size]" style={vars}>
      <div className={cn(c.inclinado && "-rotate-[4deg] py-[3cqw]")}>
      {c.chamada && (
        <div className="ml-[6%] text-[min(1.6rem,6.5cqw)] uppercase leading-none" style={{ ...ESTILO_APOIO[c.fonte], ...PINTADO }}>
          {c.chamada}
        </div>
      )}
      <h2
        className="mt-[0.5cqw] uppercase leading-[0.9]"
        style={{ ...ESTILO_TITULO[c.fonte], ...PINTADO, fontSize: tamanhoTitulo(prefs.titulo, c.fonte) }}
      >
        {prefs.titulo}
      </h2>
      {(c.assinatura || prefs.subtitulo) && (
        <div className="mt-1 flex items-start justify-between gap-3">
          {c.assinatura ? (
            <span
              className={cn("ml-[2%] whitespace-nowrap leading-none", c.inclinado ? "-rotate-[8deg]" : "-rotate-[4deg]")}
              style={{ ...ESTILO_ASSINATURA[c.letra], ...assinatura, marginTop: "-2cqw", marginBottom: 0, fontSize: `min(${3.4 * ESCALA_ASSINATURA[c.letra]}rem, ${13 * ESCALA_ASSINATURA[c.letra]}cqw)` }}
            >
              {c.assinatura}
            </span>
          ) : (
            <span />
          )}
          {prefs.subtitulo && (
            <p
              className="max-w-[58%] whitespace-pre-line text-right text-[min(0.95rem,3.6cqw)] uppercase leading-[1.1]"
              style={{ ...ESTILO_APOIO[c.fonte], ...PINTADO, marginTop: "1.5cqw", marginBottom: 0 }}
            >
              {prefs.subtitulo}
            </p>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

const CAMPO = "w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm";

/** Painel de edição do cabeçalho (some da imagem: data-nao-exportar). */
export function EditarCabecalho({
  prefs,
  mudar,
  salvar,
}: {
  prefs: PrefsMenu;
  /** Muda só na tela (enquanto digita). */
  mudar: (n: Partial<PrefsMenu>) => void;
  /** Muda e grava. */
  salvar: (n: Partial<PrefsMenu>) => void;
}) {
  const c = prefs.cabecalho;
  const cab = (n: Partial<CabecalhoMenu>) => ({ cabecalho: { ...c, ...n } });
  const cartaz = c.estilo === "cartaz";
  const grava = () => salvar({});

  return (
    <div data-nao-exportar className="space-y-3 rounded-xl border border-dashed border-orange-500/40 bg-black/20 p-3 text-left">
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted">Cabeçalho</span>
        {(["cartaz", "simples"] as const).map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => salvar(cab({ estilo: e }))}
            className={cn("rounded-lg border px-3 py-1", c.estilo === e ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted")}
          >
            {e === "cartaz" ? "Cartaz" : "Simples"}
          </button>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {cartaz && (
          <label className="space-y-1 text-[11px] text-muted">
            Chamada (em cima)
            <input value={c.chamada} maxLength={40} onChange={(e) => mudar(cab({ chamada: e.target.value }))} onBlur={grava} className={CAMPO} placeholder="Escolha o seu" />
          </label>
        )}
        <label className="space-y-1 text-[11px] text-muted">
          Título
          <input value={prefs.titulo} maxLength={60} onChange={(e) => mudar({ titulo: e.target.value })} onBlur={grava} className={CAMPO} />
        </label>
        {cartaz && (
          <label className="space-y-1 text-[11px] text-muted">
            Assinatura (à mão)
            <input value={c.assinatura} maxLength={30} onChange={(e) => mudar(cab({ assinatura: e.target.value }))} onBlur={grava} className={CAMPO} placeholder="da casa" />
          </label>
        )}
        <label className="space-y-1 text-[11px] text-muted sm:col-span-2">
          {cartaz ? "Texto ao lado (Enter quebra a linha)" : "Subtítulo"}
          <textarea
            value={prefs.subtitulo}
            maxLength={120}
            rows={3}
            onChange={(e) => mudar({ subtitulo: e.target.value })}
            onBlur={grava}
            className={cn(CAMPO, "resize-none")}
          />
        </label>
      </div>

      <div className="space-y-1">
        <span className="text-[11px] text-muted">Letra do título</span>
        <div className="flex flex-wrap gap-2">
          {FONTES_TITULO.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => salvar(cab({ fonte: f.id }))}
              className={cn("rounded-lg border px-3 py-1.5 text-sm uppercase", c.fonte === f.id ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted hover:text-fg")}
              style={ESTILO_TITULO[f.id]}
            >
              {f.nome}
            </button>
          ))}
        </div>
      </div>

      {cartaz && (
        <div className="space-y-1">
          <span className="text-[11px] text-muted">Letra da assinatura</span>
          <div className="flex flex-wrap gap-2">
            {LETRAS_ASSINATURA.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => salvar(cab({ letra: f.id }))}
                className={cn("rounded-lg border px-3 py-1 text-lg leading-tight", c.letra === f.id ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted hover:text-fg")}
                style={ESTILO_ASSINATURA[f.id]}
              >
                {f.nome}
              </button>
            ))}
          </div>
        </div>
      )}

      <EscolherCor rotulo="Cor do cabeçalho" cor={c.cor} corPadrao={COR_TEMA} textoPadrao="Voltar à cor do tema" salvar={(cor) => salvar(cab({ cor }))} />

      {cartaz && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <span>Cor da assinatura</span>
          <button
            type="button"
            onClick={() => salvar(cab({ corAssinatura: null }))}
            className={cn("rounded-lg border px-2 py-1", !c.corAssinatura ? "border-accent/60 text-accent" : "border-line")}
          >
            Igual ao título
          </button>
          {["#ffffff", "#f5ecd7"].map((h) => (
            <button
              key={h}
              type="button"
              aria-label={h === "#ffffff" ? "Branco" : "Creme"}
              title={h === "#ffffff" ? "Branco" : "Creme"}
              onClick={() => salvar(cab({ corAssinatura: h }))}
              className={cn("size-6 rounded-full", c.corAssinatura === h ? "ring-2 ring-white ring-offset-2 ring-offset-black" : "ring-1 ring-white/20")}
              style={{ background: h }}
            />
          ))}
          <input
            type="color"
            aria-label="Outra cor da assinatura"
            defaultValue={c.corAssinatura ?? "#ffffff"}
            key={c.corAssinatura ?? "x"}
            onBlur={(e) => salvar(cab({ corAssinatura: e.target.value }))}
            className="h-6 w-9 cursor-pointer rounded border border-line bg-transparent"
          />
        </div>
      )}

      <div className="flex flex-wrap gap-4 text-xs text-muted">
        {cartaz && (
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={c.inclinado} onChange={(e) => salvar(cab({ inclinado: e.target.checked }))} />
            Inclinado (jeito de cartaz)
          </label>
        )}
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={prefs.mostrar_estoque} onChange={(e) => salvar({ mostrar_estoque: e.target.checked })} />
          Mostrar quantos gramas tem disponível
        </label>
      </div>
    </div>
  );
}
