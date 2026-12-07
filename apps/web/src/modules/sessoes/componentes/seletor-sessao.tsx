"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ChevronDown, FlaskConical, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { apagarSessao, criarSessao, trocarSessao } from "../acoes";
import type { Sessao, SituacaoSessoes } from "../tipos";

function Bolinha({ cor }: { cor: string }) {
  return <span className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: cor }} />;
}

/** "Sessão: Real ▾" — troca entre a conta real e as sessões de teste (cada uma é uma conta à parte, começa vazia). */
export function SeletorSessao({ s }: { s: SituacaoSessoes }) {
  const [aberto, setAberto] = useState(false);
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState("");
  const [apagando, setApagando] = useState<Sessao | null>(null);
  const [pendente, iniciar] = useTransition();
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false);
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  const rodar = (fn: () => Promise<{ erro: string } | undefined>, ok?: string) =>
    iniciar(async () => {
      const r = await fn();
      if (r?.erro) return void toast.error(r.erro);
      if (ok) toast.success(ok);
      setAberto(false);
      setCriando(false);
      setApagando(null);
      setNome("");
    });

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        disabled={pendente}
        className={cn(
          "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs disabled:opacity-60",
          s.atual.real ? "border-line bg-card text-muted hover:text-fg" : "border-black/20 bg-black/15 font-semibold text-black",
        )}
      >
        {s.atual.real ? <Bolinha cor={s.atual.cor} /> : <FlaskConical size={13} />}
        {pendente ? "Trocando…" : <>Sessão: {s.atual.nome}</>}
        <ChevronDown size={13} />
      </button>

      {aberto && (
        <div className="fixed inset-x-3 top-16 z-50 max-h-[75vh] overflow-y-auto rounded-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1 sm:w-72 border border-line bg-panel p-2 text-sm shadow-xl">
          {!s.configurado && (
            <p className="mb-2 rounded-lg border border-amber-400/30 bg-amber-400/10 p-2 text-xs text-amber-200">
              {s.falha ? (
                <>A chave secreta está configurada, mas o banco recusou: {s.falha}</>
              ) : (
                <>
                  Para criar e trocar sessões falta configurar a chave secreta do Supabase no servidor (variável <b>SUPABASE_SECRET_KEY</b>).
                </>
              )}
            </p>
          )}
          <ul className="space-y-0.5">
            {s.lista.map((x) => (
              <li key={x.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  disabled={pendente || x.id === s.atual.id || !s.configurado}
                  onClick={() => rodar(() => trocarSessao(x.id))}
                  className={cn(
                    "flex flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-hover disabled:cursor-default",
                    x.id === s.atual.id && "bg-hover font-medium",
                  )}
                >
                  <Bolinha cor={x.cor} />
                  <span className="flex-1 truncate">{x.real ? "Real (seus dados de verdade)" : x.nome}</span>
                  {x.id === s.atual.id && <span className="text-xs text-faint">agora</span>}
                </button>
                {!x.real && (
                  <button
                    type="button"
                    title="Apagar esta sessão"
                    onClick={() => setApagando(x)}
                    className="rounded p-1 text-faint opacity-60 hover:text-red-300 group-hover:opacity-100"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </li>
            ))}
          </ul>

          {apagando && (
            <div className="mt-2 space-y-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-xs">
              <p className="text-red-200">
                Apagar a sessão <b>{apagando.nome}</b> e <b>tudo</b> que foi feito nela? Não dá para desfazer. A conta Real não é afetada.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pendente}
                  onClick={() => rodar(() => apagarSessao(apagando.id), `Sessão "${apagando.nome}" apagada.`)}
                  className="rounded-md bg-red-500 px-2.5 py-1 font-semibold text-white disabled:opacity-60"
                >
                  {pendente ? "Apagando…" : "Apagar de vez"}
                </button>
                <button type="button" onClick={() => setApagando(null)} className="text-muted underline">
                  cancelar
                </button>
              </div>
            </div>
          )}

          <div className="mt-2 border-t border-line pt-2">
            {criando ? (
              <div className="flex gap-1">
                <input
                  autoFocus
                  value={nome}
                  maxLength={60}
                  onChange={(e) => setNome(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && nome.trim() && rodar(() => criarSessao(nome))}
                  placeholder="ex.: Teste do cliente"
                  className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-2 py-1.5 text-sm"
                />
                <button
                  type="button"
                  disabled={pendente || !nome.trim()}
                  onClick={() => rodar(() => criarSessao(nome))}
                  className="rounded-lg bg-accent px-2.5 text-xs font-semibold text-black disabled:opacity-60"
                >
                  {pendente ? "…" : "Criar"}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!s.configurado}
                onClick={() => setCriando(true)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-accent hover:bg-hover disabled:opacity-50"
              >
                <Plus size={14} /> Nova sessão (sistema limpo)
              </button>
            )}
            <p className="mt-1 px-2 text-xs text-faint">
              Cada sessão é separada: começa vazia e nada nela mexe nos dados reais.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
