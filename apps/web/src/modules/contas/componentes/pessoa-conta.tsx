"use client";

import { useState, useTransition } from "react";
import { Pencil, UserPen } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { SeletorFornecedor, type OpcaoFornecedor } from "@/modules/pessoas/componentes/seletor-fornecedor";
import { definirPessoaConta } from "../acoes";

/**
 * Definir/trocar de quem é a conta. Escolheu na lista (ou criou alguém novo), já salva; o aviso tem "Desfazer".
 * `compacto`: versão da lista de contas (só um lápis ao lado do nome).
 */
export function PessoaConta({
  contaId,
  atual,
  pessoas,
  tipo,
  compacto = false,
}: {
  contaId: string;
  atual: { id: string; nome: string } | null;
  pessoas: OpcaoFornecedor[];
  tipo: "receber" | "pagar";
  compacto?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();

  function salvar(id: string | null) {
    if (id === (atual?.id ?? null)) return setAberto(false);
    iniciar(async () => {
      const r = await definirPessoaConta(contaId, id);
      if ("erro" in r) return void toast.error(r.erro);
      setAberto(false);
      const nome = pessoas.find((p) => p.id === id)?.nome;
      toast.success(nome ? `A conta agora é de ${nome}.` : id ? "Pessoa definida." : "A conta ficou sem pessoa.", {
        duration: 10_000,
        action: {
          label: "Desfazer",
          onClick: () => void definirPessoaConta(contaId, atual?.id ?? null).then((x) => "erro" in x && toast.error(x.erro)),
        },
      });
    });
  }

  if (aberto)
    return (
      <div className={cn("flex items-center gap-1", compacto ? "min-w-44" : "w-full max-w-xs")} onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0 flex-1">
          <SeletorFornecedor
            compacto
            tipoNovo={tipo === "receber" ? "cliente" : "fornecedor"}
            fornecedores={pessoas}
            valor={atual?.id ?? null}
            aoMudar={salvar}
            desabilitado={pendente}
          />
        </div>
        <button type="button" onClick={() => setAberto(false)} className="shrink-0 px-1 text-xs text-muted" aria-label="Fechar">
          ✕
        </button>
      </div>
    );

  if (compacto)
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        title={atual ? "Trocar a pessoa" : "Definir a pessoa"}
        className={cn(
          "inline-flex items-center gap-1 rounded px-1 py-0.5 text-[11px]",
          atual ? "text-faint hover:text-fg" : "border border-amber-400/40 bg-amber-400/10 text-amber-200",
        )}
      >
        <Pencil size={11} /> {!atual && "definir pessoa"}
      </button>
    );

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
      <UserPen size={14} /> {atual ? "Trocar pessoa" : "Definir de quem é"}
    </button>
  );
}
