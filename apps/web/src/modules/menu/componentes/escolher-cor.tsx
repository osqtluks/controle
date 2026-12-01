"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { GEMAS, PASTEIS, VIBES, type CorCard } from "../cores";

/** Amostra redonda de uma cor (sólida ou degradê). */
function Amostra({ cor, ativa, nome, onClick }: { cor: CorCard; ativa: boolean; nome: string; onClick: () => void }) {
  const [a, b, c] = cor.split(",");
  return (
    <button
      type="button"
      title={nome}
      aria-label={nome}
      aria-pressed={ativa}
      onClick={onClick}
      className={cn("size-7 shrink-0 rounded-full ring-offset-2 ring-offset-black transition-transform hover:scale-110", ativa ? "ring-2 ring-white" : "ring-1 ring-white/20")}
      style={{
        background: b ? `linear-gradient(135deg, ${[a, b, c].filter(Boolean).join(", ")})` : `radial-gradient(circle at 30% 30%, #ffffffaa, ${a} 45%, ${a})`,
        boxShadow: `0 0 10px ${b ?? a}66`,
      }}
    />
  );
}

/**
 * Cor do card Premium: pedras preciosas, degradês pastel ou qualquer cor no seletor.
 * Com "Degradê" ligado, escolhe duas cores (borda, botão em destaque e selo ficam em degradê).
 */
export function EscolherCor({
  cor,
  salvar,
  rotulo = "Cor do card",
  corPadrao = "#f5b921",
  textoPadrao = "Voltar ao dourado",
}: {
  cor: CorCard | null;
  salvar: (c: CorCard | null) => void;
  rotulo?: string;
  /** Cor usada quando nada foi escolhido (null). */
  corPadrao?: CorCard;
  textoPadrao?: string;
}) {
  const [c1, c2] = (cor ?? corPadrao).split(",") as [string, string | undefined];
  const [degrade, setDegrade] = useState(!!c2);
  const [segunda, setSegunda] = useState(c2 ?? "#a6c1ee");

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">{rotulo}</span>
        {cor && (
          <button type="button" onClick={() => salvar(null)} className="text-[11px] text-muted underline hover:text-fg">
            {textoPadrao}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-14 text-[10px] uppercase tracking-wide text-faint">Gemas</span>
        {GEMAS.map((g) => (
          <Amostra key={g.nome} nome={g.nome} cor={g.cor} ativa={cor === g.cor || (!cor && g.cor === corPadrao)} onClick={() => salvar(g.cor === corPadrao ? null : g.cor)} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-14 text-[10px] uppercase tracking-wide text-faint">Pastel</span>
        {PASTEIS.map((g) => (
          <Amostra key={g.nome} nome={g.nome} cor={g.cor} ativa={cor === g.cor} onClick={() => salvar(g.cor)} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-14 text-[10px] uppercase tracking-wide text-faint">Vibes</span>
        {VIBES.map((g) => (
          <Amostra key={g.nome} nome={g.nome} cor={g.cor} ativa={cor === g.cor} onClick={() => salvar(g.cor)} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="w-14 text-[10px] uppercase tracking-wide text-faint">Sua cor</span>
        {/* onChange do seletor dispara a cada arrasto; salva só ao soltar (blur) para não gravar dezenas de vezes. */}
        <input
          type="color"
          aria-label="Cor principal"
          defaultValue={c1}
          key={`a-${c1}`}
          onBlur={(e) => salvar(degrade ? `${e.target.value},${segunda}` : e.target.value)}
          className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent"
        />
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={degrade}
            onChange={(e) => {
              setDegrade(e.target.checked);
              salvar(e.target.checked ? `${c1},${segunda}` : c1);
            }}
          />
          Degradê
        </label>
        {degrade && (
          <input
            type="color"
            aria-label="Segunda cor do degradê"
            defaultValue={segunda}
            key={`b-${segunda}`}
            onBlur={(e) => {
              setSegunda(e.target.value);
              salvar(`${c1},${e.target.value}`);
            }}
            className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent"
          />
        )}
      </div>
    </div>
  );
}
