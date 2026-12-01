"use client";

import { useState, useTransition } from "react";
import { BadgePercent, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { descreverPromo, formatBRL, motivoInelegivel } from "@ct/core";
import { cn } from "@/lib/cn";
import { ativarPromocao, desfazerExclusaoPromocao, excluirPromocao } from "../acoes";
import { agoraSP, contextoPromo, DIAS_SEMANA, paraCore, type PromocaoLinha } from "../tipos";
import { FormPromocao } from "./form-promocao";

function quando(p: PromocaoLinha): string {
  const partes: string[] = [];
  const d = (s: string) => s.split("-").reverse().slice(0, 2).join("/");
  if (p.inicio || p.fim) partes.push(p.inicio && p.fim ? `${d(p.inicio)} a ${d(p.fim)}` : p.inicio ? `a partir de ${d(p.inicio)}` : `até ${d(p.fim!)}`);
  if (p.dias.length) partes.push(p.dias.map((x) => DIAS_SEMANA[x]).join(", "));
  if (p.hora_de && p.hora_ate) partes.push(`${p.hora_de.slice(0, 5)}–${p.hora_ate.slice(0, 5)}`);
  return partes.join(" · ");
}

function publico(p: PromocaoLinha): string {
  const c = p.clientes;
  return c.tipo === "todos"
    ? ""
    : c.tipo === "novos"
      ? "primeira compra"
      : c.tipo === "sumidos"
        ? `sumidos há ${c.dias}+ dias`
        : c.tipo === "nCompraMes"
          ? `${c.n}ª compra do mês`
          : c.tipo === "marcacao"
            ? `só ${c.flag}`
            : `${c.ids.length} pessoa(s)`;
}

export function ListaPromocoes({
  promocoes,
  usos,
  produtos,
  categorias,
  pessoas,
}: {
  promocoes: PromocaoLinha[];
  usos: Record<string, { total: number; desconto: number }>;
  produtos: { id: string; nome: string }[];
  categorias: string[];
  pessoas: { id: string; nome: string }[];
}) {
  const [editando, setEditando] = useState<PromocaoLinha | "nova" | null>(null);
  const [, iniciar] = useTransition();
  const agora = agoraSP();

  function status(p: PromocaoLinha): { texto: string; cor: string } {
    if (!p.ativa) return { texto: "pausada", cor: "bg-white/10 text-muted" };
    const ctx = contextoPromo(null, { [p.id]: { total: usos[p.id]?.total ?? 0, porCliente: {} } }, 0, agora);
    const m = motivoInelegivel({ ...paraCore(p), limitePorCliente: null, clientes: { tipo: "todos" } }, ctx);
    if (!m) return { texto: "valendo agora", cor: "bg-emerald-500/15 text-emerald-300" };
    if (m === "ainda não começou") return { texto: "agendada", cor: "bg-sky-500/15 text-sky-300" };
    if (m === "já terminou") return { texto: "encerrada", cor: "bg-white/10 text-faint" };
    if (m === "esgotou") return { texto: "esgotada", cor: "bg-orange-500/15 text-orange-300" };
    return { texto: m, cor: "bg-white/10 text-muted" };
  }

  if (editando)
    return (
      <section className="rounded-xl border border-line bg-card p-4">
        <h2 className="mb-3 font-medium">{editando === "nova" ? "Nova promoção" : `Editar “${editando.nome}”`}</h2>
        <FormPromocao inicial={editando === "nova" ? undefined : editando} produtos={produtos} categorias={categorias} pessoas={pessoas} onFim={() => setEditando(null)} />
      </section>
    );

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button type="button" onClick={() => setEditando("nova")} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black">
          <Plus size={16} /> Nova promoção
        </button>
      </div>
      {promocoes.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
          <BadgePercent size={28} className="text-faint" />
          Nenhuma promoção ainda. Ex.: “10% em tudo acima de 5 g”, “frete grátis acima de R$ 200”, “happy hour de sexta das 18h às 22h”, “primeira compra com 15%”.
        </div>
      ) : (
        <ul className="space-y-2">
          {promocoes.map((p) => {
            const st = status(p);
            const u = usos[p.id];
            return (
              <li key={p.id} className={cn("flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3", p.ativa ? "border-line" : "border-line/50 opacity-70")}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{p.nome}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px]", st.cor)}>{st.texto}</span>
                  </div>
                  <div className="text-xs text-fuchsia-300">🏷️ {descreverPromo(paraCore(p))}</div>
                  <div className="text-[11px] text-muted">
                    {[quando(p), publico(p), p.limite_total ? `limite ${p.limite_total}` : "", p.limite_por_cliente ? `${p.limite_por_cliente}x por cliente` : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                <div className="text-right text-xs tabular-nums text-muted">
                  {u?.total ?? 0} uso(s)
                  {u?.desconto ? <div className="text-faint">−{formatBRL(u.desconto)}</div> : null}
                </div>
                <div className="flex items-center gap-1">
                  <label className="flex items-center gap-1 text-xs text-muted" title={p.ativa ? "Pausar" : "Ativar"}>
                    <input
                      type="checkbox"
                      checked={p.ativa}
                      onChange={(e) => iniciar(async () => void (await ativarPromocao(p.id, e.target.checked).then((r) => "erro" in r && toast.error(r.erro))))}
                    />
                    ativa
                  </label>
                  <button type="button" onClick={() => setEditando(p)} className="rounded p-1.5 text-muted hover:text-fg" aria-label={`Editar ${p.nome}`}>
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      iniciar(async () => {
                        const r = await excluirPromocao(p.id);
                        if ("erro" in r) return void toast.error(r.erro);
                        toast(`“${p.nome}” foi excluída.`, {
                          duration: 10_000,
                          action: { label: "Desfazer", onClick: () => void desfazerExclusaoPromocao(p.id, r.ativa) },
                        });
                      })
                    }
                    className="rounded p-1.5 text-muted hover:text-red-300"
                    aria-label={`Excluir ${p.nome}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
