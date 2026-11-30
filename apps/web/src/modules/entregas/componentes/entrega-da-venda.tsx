"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { formatBRL, formatLucro, lucroEntrega } from "@ct/core";
import { Campo, Erro, Input, Select } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { formatDataHora } from "@/lib/datas";
import { definirEntrega } from "../acoes";
import { situacaoPagamento, type Entrega } from "../tipos";
import { Estrelas } from "./confirmar-entrega";

/** Card de entrega na página da venda: situação e edição (retirada/entrega, quem entrega, frete). */
export function EntregaDaVenda({
  vendaId,
  e,
  freteCents,
  fiado,
  entregadores,
}: {
  vendaId: string;
  e: Entrega | null;
  freteCents: number;
  fiado: boolean;
  entregadores: { id: string; nome: string }[];
}) {
  const [editando, setEditando] = useState(false);
  const [modo, setModo] = useState<"nenhuma" | "retirada" | "entrega">(e?.modo ?? "nenhuma");
  const [entregador, setEntregador] = useState(e?.entregador_id ?? "");
  const [frete, setFrete] = useState(freteCents ? (freteCents / 100).toFixed(2).replace(".", ",") : "");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const feita = e?.status === "feita";
  const s = e ? situacaoPagamento(e) : null;

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const r = await definirEntrega(vendaId, { modo, entregador_id: entregador || null, frete });
      if ("erro" in r) return setErro(r.erro);
      setEditando(false);
      toast.success("Entrega atualizada.");
    });
  }

  return (
    <div className="rounded-xl border border-line bg-card p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] text-faint">Entrega</div>
        {!feita && !editando && (
          <button type="button" onClick={() => setEditando(true)} className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
            <Pencil size={12} /> Mudar
          </button>
        )}
      </div>

      {!editando &&
        (!e ? (
          <span className="text-muted">Na hora (sem retirada nem entrega)</span>
        ) : !feita ? (
          <div>
            <span className="font-medium text-amber-300">
              {e.modo === "entrega" ? `🛵 Entrega pendente${e.entregador ? ` com ${e.entregador.nome}` : " (sem entregador)"}` : "🔔 Retirada pendente"}
            </span>
            <Link href="/entregas" className="ml-2 text-xs text-accent hover:underline">
              confirmar →
            </Link>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-emerald-300">{e.modo === "entrega" ? "Entrega feita" : "Retirada feita"}</span>
              <span className="text-xs text-muted">{e.feita_em && formatDataHora(e.feita_em)}</span>
              {e.nota && <Estrelas valor={e.nota} tam={13} />}
            </div>
            {e.modo === "entrega" && (
              <div className="text-xs text-muted">
                {e.entregador?.nome ?? "—"} cobrou {formatBRL(e.custo_entregador_cents)} · frete {formatBRL(freteCents)} · lucro da entrega{" "}
                <span className={cn(lucroEntrega(freteCents, e.custo_entregador_cents) < 0 ? "text-red-300" : "text-emerald-300")}>
                  {formatLucro(lucroEntrega(freteCents, e.custo_entregador_cents))}
                </span>
                {s === "haver" && <span className="ml-2 font-bold text-orange-300">EM HAVER</span>}
                {s === "pago" && <span className="ml-2 font-bold text-emerald-300">PAGO</span>}
              </div>
            )}
            {e.detalhes && <p className="whitespace-pre-line text-xs text-muted">{e.detalhes}</p>}
            <Link href="/entregas" className="text-xs text-accent hover:underline">
              Ver detalhes em Entregas →
            </Link>
          </div>
        ))}

      {editando && (
        <div className="mt-2 space-y-2">
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-bg p-1">
            {(
              [
                ["nenhuma", "Na hora"],
                ["retirada", "Retirada"],
                ["entrega", "Entrega"],
              ] as const
            ).map(([v, r]) => (
              <button key={v} type="button" onClick={() => setModo(v)} className={cn("rounded-md py-1.5", modo === v ? "bg-hover font-medium" : "text-muted")}>
                {r}
              </button>
            ))}
          </div>
          {modo === "entrega" && (
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <Campo rotulo="Quem entrega">
                <Select value={entregador} onChange={(x) => setEntregador(x.target.value)}>
                  <option value="">Escolher depois</option>
                  {entregadores.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nome}
                    </option>
                  ))}
                </Select>
              </Campo>
              <Campo rotulo="Frete (R$)" dica={fiado ? "Fiado: não muda" : undefined}>
                <Input inputMode="decimal" value={frete} disabled={fiado} onChange={(x) => setFrete(x.target.value)} placeholder="0,00" />
              </Campo>
            </div>
          )}
          <Erro>{erro}</Erro>
          <div className="flex gap-2">
            <button type="button" onClick={salvar} disabled={pendente} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black">
              Salvar
            </button>
            <button type="button" onClick={() => setEditando(false)} className="rounded-lg border border-line px-3 py-1.5 text-xs">
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
