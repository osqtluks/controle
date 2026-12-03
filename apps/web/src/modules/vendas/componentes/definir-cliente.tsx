"use client";

import { useState, useTransition } from "react";
import { UserPen } from "lucide-react";
import { toast } from "sonner";
import { definirClienteVenda } from "../acoes";

/**
 * "Para quem foi essa venda?" — escolher depois, quando não preencheu na hora.
 * Se a venda foi no fiado, a dívida passa para a pessoa escolhida (fica registrado na conta).
 */
export function DefinirCliente({
  vendaId,
  atual,
  pessoas,
  fiado,
}: {
  vendaId: string;
  atual: { id: string; nome: string } | null;
  pessoas: { id: string; nome: string }[];
  fiado: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [escolhido, setEscolhido] = useState(atual?.id ?? "");
  const [pendente, iniciar] = useTransition();

  function salvar() {
    const novo = escolhido || null;
    iniciar(async () => {
      const r = await definirClienteVenda(vendaId, novo);
      if ("erro" in r) return void toast.error(r.erro);
      setAberto(false);
      const nome = pessoas.find((p) => p.id === novo)?.nome;
      toast.success(nome ? `Venda agora é de ${nome}.` : "Venda ficou sem cliente.", {
        duration: 10_000,
        action: {
          label: "Desfazer",
          onClick: () =>
            void definirClienteVenda(vendaId, atual?.id ?? null).then((x) => ("erro" in x ? toast.error(x.erro) : setEscolhido(atual?.id ?? ""))),
        },
      });
    });
  }

  if (!aberto)
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className={
          atual
            ? "inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-fg"
            : "inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-200"
        }
      >
        <UserPen size={14} /> {atual ? "Trocar cliente" : "Definir para quem foi"}
      </button>
    );

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-accent/30 bg-accent/5 p-2 text-sm">
      <select
        autoFocus
        value={escolhido}
        onChange={(e) => setEscolhido(e.target.value)}
        aria-label="Para quem foi a venda"
        className="min-w-48 rounded-lg border border-line bg-bg px-3 py-1.5 text-sm"
      >
        <option value="">— sem cliente —</option>
        {pessoas.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={salvar}
        disabled={pendente || escolhido === (atual?.id ?? "")}
        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-50"
      >
        {pendente ? "Salvando…" : "Salvar"}
      </button>
      <button type="button" onClick={() => setAberto(false)} className="text-xs text-muted underline">
        cancelar
      </button>
      {fiado && <p className="w-full text-[11px] text-faint">A dívida dessa venda (fiado) passa para a pessoa escolhida.</p>}
    </div>
  );
}
