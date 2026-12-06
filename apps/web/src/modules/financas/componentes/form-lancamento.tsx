"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Campo, Erro, Input, Select } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { corrigirLancamento, desfazerCorrecaoLancamento, lancar } from "../acoes";
import { TIPO_CARTEIRA, type Carteira, type Categoria, type LancamentoLinha } from "../tipos";

type Tipo = "saida" | "entrada" | "transferencia";

/** Lançar gasto, entrada ou transferência entre carteiras. */
export function FormLancamento({
  carteiras,
  categorias,
  hoje,
  inicial,
  corrigindo,
  aoTerminar,
}: {
  carteiras: Carteira[];
  categorias: Categoria[];
  hoje: string;
  inicial?: { tipo: Tipo; valor: string; descricao: string; categoria: string };
  /** Corrigir este lançamento (o antigo fica estornado e o novo entra no lugar). */
  corrigindo?: LancamentoLinha;
  aoTerminar?: () => void;
}) {
  const c0 = corrigindo;
  const ativas = carteiras.filter((c) => !c.arquivada || c.id === c0?.carteira_id || c.id === c0?.destino_id);
  const [tipo, setTipo] = useState<Tipo>(c0?.tipo ?? inicial?.tipo ?? "saida");
  const [valor, setValor] = useState(c0 ? (c0.valor_cents / 100).toFixed(2).replace(".", ",") : (inicial?.valor ?? ""));
  const [descricao, setDescricao] = useState(c0?.descricao ?? inicial?.descricao ?? "");
  const [data, setData] = useState(c0?.data ?? hoje);
  const [carteira, setCarteira] = useState(c0?.carteira_id ?? ativas[0]?.id ?? "");
  const [destino, setDestino] = useState(c0?.destino_id ?? ativas[1]?.id ?? "");
  const [categoria, setCategoria] = useState(c0?.categoria_id ?? inicial?.categoria ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const cats = categorias.filter((c) => !c.arquivada && c.tipo === (tipo === "entrada" ? "entrada" : "saida"));

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const dados = { tipo, valor, data, descricao, carteira_id: carteira, destino_id: destino || null, categoria_id: categoria || null };
      if (c0) {
        const r = await corrigirLancamento(c0.id, dados);
        if ("erro" in r) return setErro(r.erro);
        toast.success("Lançamento corrigido.", {
          duration: 10_000,
          action: { label: "Desfazer", onClick: () => void desfazerCorrecaoLancamento(r.id, c0.id).then((x) => "erro" in x && toast.error(x.erro)) },
        });
        aoTerminar?.();
        return;
      }
      const r = await lancar(dados);
      if ("erro" in r) return setErro(r.erro);
      toast.success(tipo === "saida" ? "Gasto lançado." : tipo === "entrada" ? "Entrada lançada." : "Transferência feita.");
      setValor("");
      setDescricao("");
    });
  }

  return (
    <div data-rascunho="lancamento" className="space-y-3">
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-bg p-1 text-sm">
        {(
          [
            ["saida", "− Gasto", "bg-red-500/20 text-red-200"],
            ["entrada", "+ Entrada", "bg-emerald-500/20 text-emerald-200"],
            ["transferencia", "⇄ Transferir", "bg-sky-500/20 text-sky-200"],
          ] as const
        ).map(([t, r, cor]) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTipo(t);
              setCategoria("");
            }}
            className={cn("rounded-md py-2 font-medium", tipo === t ? cor : "text-muted")}
          >
            {r}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_140px] gap-2">
        <Campo rotulo="Valor (R$)">
          <Input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" className="text-lg font-semibold" />
        </Campo>
        <Campo rotulo="Data">
          <Input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
      </div>
      <Campo rotulo="Descrição (opcional)">
        <Input value={descricao} maxLength={200} onChange={(e) => setDescricao(e.target.value)} placeholder={tipo === "saida" ? "ex.: mercado do mês" : ""} />
      </Campo>
      <div className={cn("grid gap-2", tipo === "transferencia" && "grid-cols-2")}>
        <Campo rotulo={tipo === "transferencia" ? "De" : tipo === "entrada" ? "Entrou em" : "Saiu de"}>
          <Select value={carteira} onChange={(e) => setCarteira(e.target.value)}>
            {ativas.map((c) => (
              <option key={c.id} value={c.id}>
                {TIPO_CARTEIRA[c.tipo].emoji} {c.nome}
              </option>
            ))}
          </Select>
        </Campo>
        {tipo === "transferencia" && (
          <Campo rotulo="Para">
            <Select value={destino} onChange={(e) => setDestino(e.target.value)}>
              {ativas.map((c) => (
                <option key={c.id} value={c.id}>
                  {TIPO_CARTEIRA[c.tipo].emoji} {c.nome}
                </option>
              ))}
            </Select>
          </Campo>
        )}
      </div>
      {tipo !== "transferencia" && (
        <div className="space-y-1">
          <span className="text-xs font-medium text-muted">Categoria</span>
          <div className="flex flex-wrap gap-1">
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoria(categoria === c.id ? "" : c.id)}
                className={cn("rounded-full border px-2.5 py-1 text-xs", categoria === c.id ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:text-fg")}
              >
                {c.emoji} {c.nome}
              </button>
            ))}
          </div>
        </div>
      )}
      <Erro>{erro}</Erro>
      <button type="button" onClick={salvar} disabled={pendente} className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-black disabled:opacity-50">
        {pendente ? "Salvando…" : c0 ? "Salvar correção" : "Lançar"}
      </button>
    </div>
  );
}
