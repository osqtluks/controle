"use client";

import { useEffect, useState, useTransition } from "react";
import { BookmarkPlus, Plus, X } from "lucide-react";
import { toast } from "sonner";
import {
  formatBps,
  formatBRL,
  formatLucro,
  margemBps,
  MAX_FAIXAS,
  parseBRL,
  parseGrams,
  PRESETS_FAIXAS,
  type TabelaPreco,
  DG_POR_GRAMA,
  dgToGrams,
  gramsToDg,
} from "@ct/core";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { excluirModelo, listarModelos, recriarModelo, salvarModelo } from "../acoes";
import type { ModeloFaixas } from "../tipos";

export const centsParaTexto = (c: number | null | undefined) =>
  c === null || c === undefined ? "" : (c / 100).toFixed(2).replace(".", ",");

const dgParaTexto = (dg: number) => String(dgToGrams(dg)).replace(".", ",");

/** Quais vendas já feitas recebem o custo novo ao corrigir o valor pago (valor vai para `lerVendasDias`). */
export function OpcoesVendas({ name, className, value, onChange }: { name?: string; className?: string; value?: string; onChange?: (v: string) => void }) {
  return (
    <select
      name={name}
      className={className}
      {...(value !== undefined ? { value, onChange: (e) => onChange?.(e.target.value) } : { defaultValue: "todas" })}
    >
      <option value="todas">Atualizar todas as vendas com o valor novo (lucro certo em tudo)</option>
      <option value="5">Atualizar só as vendas dos últimos 5 dias</option>
      <option value="10">Atualizar só as vendas dos últimos 10 dias</option>
      <option value="15">Atualizar só as vendas dos últimos 15 dias</option>
      <option value="30">Atualizar só as vendas dos últimos 30 dias</option>
      <option value="nenhuma">Não mexer nas vendas feitas: vale só daqui pra frente</option>
    </select>
  );
}

export interface PrecosIniciais {
  custo: number | null;
  faixas: TabelaPreco;
}

interface LinhaFaixa {
  chave: number;
  g: string;
  preco: string;
}

/**
 * Pago por grama + faixas de venda personalizadas (1 a 6): "a partir de X g → R$ Y/g".
 * Envia `custo_ref` e `faixas` (JSON [{g, preco}] em texto, validado no servidor).
 */
/** `existente`: produto já cadastrado (pode ter vendas) → ao mudar o valor pago, pergunta quais vendas atualizar. */
export function CamposPreco({ iniciais, existente = false }: { iniciais: PrecosIniciais; existente?: boolean }) {
  const [custo, setCusto] = useState(centsParaTexto(iniciais.custo));
  const [seq, setSeq] = useState(100);
  /** Como digita o preço: por grama ("R$ 85/g") ou pelo pacote ("3 g por R$ 255"). */
  const [modo, setModo] = useState<"grama" | "pacote">(iniciais.faixas.some((f) => f.pacoteCents != null) ? "pacote" : "grama");
  const [linhas, setLinhas] = useState<LinhaFaixa[]>(() =>
    (iniciais.faixas.length ? iniciais.faixas : [{ minDg: gramsToDg(3), precoCents: 0 }]).map((f, i) => ({
      chave: i,
      g: dgParaTexto(f.minDg),
      preco:
        f.pacoteCents != null
          ? centsParaTexto(f.pacoteCents)
          : f.precoCents
            ? centsParaTexto(f.precoCents)
            : "",
    })),
  );

  /** Troca o jeito de digitar convertendo os valores que já estão lá. */
  function trocarModo(novo: "grama" | "pacote") {
    if (novo === modo) return;
    setLinhas((ls) =>
      ls.map((l) => {
        const dg = parseGrams(l.g);
        const v = parseBRL(l.preco);
        if (!dg || v === null) return l;
        const conv = novo === "pacote" ? Math.round((v * dg) / DG_POR_GRAMA) : Math.round((v * DG_POR_GRAMA) / dg);
        return { ...l, preco: centsParaTexto(conv) };
      }),
    );
    setModo(novo);
  }
  /** Preço por grama da linha (para lucro e conferência). */
  const porGrama = (l: LinhaFaixa) => {
    const v = parseBRL(l.preco);
    const dg = parseGrams(l.g);
    if (v === null) return null;
    return modo === "pacote" ? (dg ? Math.round((v * DG_POR_GRAMA) / dg) : null) : v;
  };

  const c = parseBRL(custo);
  const [modelos, setModelos] = useState<ModeloFaixas[]>([]);
  const [nomeModelo, setNomeModelo] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  useEffect(() => {
    listarModelos().then(setModelos).catch(() => {});
  }, []);

  function aplicarModelo(m: ModeloFaixas) {
    const pac = m.faixas.some((f) => f.pacote_cents != null);
    setModo(pac ? "pacote" : "grama");
    setLinhas(
      m.faixas.map((f, i) => ({
        chave: seq + i,
        g: dgParaTexto(f.min_dg),
        preco: centsParaTexto(pac ? (f.pacote_cents ?? Math.round((f.preco_cents * f.min_dg) / DG_POR_GRAMA)) : f.preco_cents),
      })),
    );
    setSeq((s) => s + m.faixas.length);
    toast(`Modelo "${m.nome}" aplicado. Confira e salve.`);
  }

  function apagarModelo(m: ModeloFaixas) {
    setModelos((ms) => ms.filter((x) => x.id !== m.id));
    excluirModelo(m.id)
      .then(() =>
        toast(`Modelo "${m.nome}" excluído.`, {
          action: {
            label: "Desfazer",
            onClick: () => recriarModelo(m).then(() => setModelos((ms) => [...ms, m].sort((a, b) => a.nome.localeCompare(b.nome)))),
          },
        }),
      )
      .catch((e: Error) => toast.error(e.message));
  }

  function guardarModelo() {
    if (!nomeModelo?.trim()) return;
    iniciar(async () => {
      const r = await salvarModelo(nomeModelo, json);
      if ("erro" in r) return void toast.error(r.erro);
      setModelos((ms) => [...ms, r].sort((a, b) => a.nome.localeCompare(b.nome)));
      setNomeModelo(null);
      toast.success(`Modelo "${r.nome}" salvo. Use em outros produtos.`);
    });
  }

  function aplicarPreset(gs: number[]) {
    // Mantém os preços que já existiam nas mesmas posições.
    setLinhas((ls) => gs.map((g, i) => ({ chave: seq + i, g: String(g).replace(".", ","), preco: ls[i]?.preco ?? "" })));
    setSeq((s) => s + gs.length);
  }

  function adicionar() {
    const ultimo = parseGrams(linhas[linhas.length - 1]?.g ?? "") ?? 0;
    setLinhas((ls) => [...ls, { chave: seq, g: ultimo ? dgParaTexto(ultimo * 2) : "", preco: "" }]);
    setSeq((s) => s + 1);
  }

  const ordenadas = [...linhas].sort((a, b) => (parseGrams(a.g) ?? 1e9) - (parseGrams(b.g) ?? 1e9));
  const valores = linhas.map((l) => parseGrams(l.g));
  const repetidas = new Set(valores.filter((v, i) => v !== null && valores.indexOf(v) !== i));
  const json = JSON.stringify(ordenadas.map((l) => ({ g: l.g, preco: l.preco, pacote: modo === "pacote" })));

  return (
    <div className="space-y-3">
      <input type="hidden" name="faixas" value={json} />
      <label className="block max-w-[50%] space-y-1">
        <span className="text-sm font-medium text-muted">Pago por grama (R$)</span>
        <Input name="custo_ref" inputMode="decimal" placeholder="0,00" value={custo} onChange={(e) => setCusto(e.target.value)} />
      </label>
      {existente && custo.trim() !== "" && custo.trim() !== centsParaTexto(iniciais.custo) && (
        <label className="block space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3">
          <span className="text-sm font-medium text-fg">Mudou o valor pago. E as vendas que já saíram desse estoque?</span>
          <OpcoesVendas name="recalcular_vendas" className="w-full rounded-md border border-line bg-bg px-2 py-2 text-sm" />
          <span className="block text-xs text-faint">
            O estoque que ainda tem passa a custar o valor novo de qualquer jeito. Isso vale para as entradas que estavam no valor antigo
            ou a R$ 0; compras feitas a outro preço ficam como estão.
          </span>
        </label>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted">Vendo</span>
            <div className="flex rounded-md border border-line bg-bg p-0.5 text-xs">
              {(
                [
                  ["grama", "por grama"],
                  ["pacote", "por pacote"],
                ] as const
              ).map(([m, r]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => trocarModo(m)}
                  className={cn("rounded px-2 py-1", modo === m ? "bg-hover font-semibold text-fg" : "text-muted")}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {PRESETS_FAIXAS.map((p) => (
              <button
                key={p.join("-")}
                type="button"
                onClick={() => aplicarPreset(p)}
                className="rounded-md border border-line px-2 py-1 text-[11px] text-muted hover:bg-hover hover:text-fg"
                title="Usar essas faixas"
              >
                {p.join(" · ")} g
              </button>
            ))}
          </div>
        </div>

        {modelos.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] text-faint">Minhas tabelas:</span>
            {modelos.map((m) => (
              <span key={m.id} className="inline-flex items-center rounded-md border border-accent/40 bg-accent/10 text-[11px] text-accent">
                <button type="button" onClick={() => aplicarModelo(m)} className="px-2 py-1" title="Aplicar faixas e preços">
                  {m.nome}
                </button>
                <button type="button" onClick={() => apagarModelo(m)} className="pr-1.5 text-accent/60 hover:text-red-400" aria-label={`Excluir modelo ${m.nome}`}>
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        {linhas.map((l, i) => {
          const dg = parseGrams(l.g);
          const v = porGrama(l);
          const lucro = c !== null && v !== null ? v - c : null;
          const margem = c !== null && v !== null ? margemBps(v, c) : null;
          const repetida = dg !== null && repetidas.has(dg);
          return (
            <div key={l.chave} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-faint">{modo === "pacote" ? "pacote de" : "a partir de"}</span>
                <Input
                  inputMode="decimal"
                  value={l.g}
                  onChange={(e) => setLinhas((ls) => ls.map((x) => (x.chave === l.chave ? { ...x, g: e.target.value } : x)))}
                  className={cn("pl-[5.5rem] pr-7 text-base font-semibold", l.g && (dg === null || repetida) && "border-red-500")}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-faint">g</span>
              </div>
              <div>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-faint">R$</span>
                  <Input
                    inputMode="decimal"
                    required={i === 0}
                    value={l.preco}
                    placeholder="0,00"
                    onChange={(e) => setLinhas((ls) => ls.map((x) => (x.chave === l.chave ? { ...x, preco: e.target.value } : x)))}
                    className="pl-9 pr-8 text-base font-semibold"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-faint">{modo === "pacote" ? "total" : "/g"}</span>
                </div>
                {modo === "pacote" && v !== null && <span className="mt-0.5 block text-[11px] text-muted">= {formatBRL(v)}/g</span>}
                {lucro !== null && (
                  <span className={cn("mt-0.5 block text-xs", lucro > 0 ? "text-emerald-400" : lucro < 0 ? "text-red-400" : "text-muted")}>
                    {formatLucro(lucro)}/g{lucro < 0 ? " (prejuízo)" : ""}
                    {margem !== null ? ` · ${formatBps(margem)}` : ""}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLinhas((ls) => ls.filter((x) => x.chave !== l.chave))}
                disabled={linhas.length === 1}
                aria-label="Tirar faixa"
                className="mt-2.5 p-1 text-faint hover:text-red-400 disabled:opacity-30"
              >
                <X size={16} />
              </button>
            </div>
          );
        })}

        {linhas.length < MAX_FAIXAS && (
          <button
            type="button"
            onClick={adicionar}
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-line px-3 py-2 text-xs text-muted hover:border-accent/50 hover:text-fg"
          >
            <Plus size={14} /> Adicionar faixa ({linhas.length}/{MAX_FAIXAS})
          </button>
        )}
        {nomeModelo === null ? (
          <button
            type="button"
            onClick={() => setNomeModelo("")}
            className="ml-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-muted hover:text-accent"
          >
            <BookmarkPlus size={14} /> Salvar como modelo
          </button>
        ) : (
          <div className="flex gap-1">
            <Input
              autoFocus
              value={nomeModelo}
              onChange={(e) => setNomeModelo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  guardarModelo();
                }
              }}
              placeholder='Nome do modelo (ex.: "Tabela premium")'
              maxLength={40}
              className="py-1.5"
            />
            <button
              type="button"
              disabled={salvando || !nomeModelo.trim()}
              onClick={guardarModelo}
              className="shrink-0 rounded-lg bg-accent px-3 text-xs font-semibold text-black disabled:opacity-50"
            >
              Salvar
            </button>
            <button type="button" onClick={() => setNomeModelo(null)} className="px-2 text-xs text-muted">
              ✕
            </button>
          </div>
        )}
        {repetidas.size > 0 && <p className="text-xs text-red-400">Duas faixas com a mesma quantidade.</p>}
        <p className="text-[11px] text-faint">
          {modo === "pacote"
            ? "O pacote sai pelo valor redondo (9 g = R$ 910). Quantidades no meio saem proporcionais ao pacote de baixo."
            : "Quem leva menos que a primeira faixa paga o preço da primeira."}
        </p>
      </div>
    </div>
  );
}
