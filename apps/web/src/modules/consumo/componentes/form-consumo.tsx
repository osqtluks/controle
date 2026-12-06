"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { formatGrams } from "@ct/core";
import { Botao, Campo, Erro, Input, Select } from "@/components/ui/form";
import { hojeISO } from "@/lib/datas";
import { desfazerConsumo, registrarConsumo } from "../acoes";
import type { OpcaoProdutoConsumo } from "../tipos";

/**
 * Registrar consumo próprio. Com `produtos`, escolhe o produto; com `produtoId`, é daquele produto
 * (página do produto). Depois de salvar, o aviso tem "Desfazer".
 */
export function FormConsumo({
  produtos,
  produtoId,
  estoqueDg,
}: {
  produtos?: OpcaoProdutoConsumo[];
  produtoId?: string;
  estoqueDg?: number;
}) {
  const hoje = hojeISO();
  const [produto, setProduto] = useState(produtoId ?? "");
  const [gramas, setGramas] = useState("");
  const [data, setData] = useState(hoje);
  const [obs, setObs] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  const disponivel = produtoId ? estoqueDg : produtos?.find((p) => p.id === produto)?.estoque_dg;

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const r = await registrarConsumo({ produtoId: produto, gramas, data, obs });
      if ("erro" in r) return setErro(r.erro);
      const nome = produtos?.find((p) => p.id === produto)?.nome;
      setGramas("");
      setObs("");
      toast.success(`Consumo registrado: ${gramas.trim()} g${nome ? ` de ${nome}` : ""}.`, {
        duration: 10_000,
        action: {
          label: "Desfazer",
          onClick: () => void desfazerConsumo(r.id).then((x) => ("erro" in x ? toast.error(x.erro) : toast("Consumo desfeito: as gramas voltaram ao estoque."))),
        },
      });
    });
  }

  return (
    <div data-rascunho="consumo" className="space-y-3">
      {produtos && (
        <Campo rotulo="Produto *">
          <Select value={produto} onChange={(e) => setProduto(e.target.value)}>
            <option value="">Escolha…</option>
            {produtos.map((p) => (
              <option key={p.id} value={p.id} disabled={p.estoque_dg <= 0}>
                {p.nome} · {formatGrams(p.estoque_dg)}
              </option>
            ))}
          </Select>
        </Campo>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Campo rotulo="Quanto (g) *" dica={disponivel !== undefined ? `Tem ${formatGrams(disponivel)}` : undefined}>
          <Input
            inputMode="decimal"
            value={gramas}
            onChange={(e) => setGramas(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && salvar()}
            placeholder="1,5"
          />
        </Campo>
        <Campo rotulo="Quando">
          <Input type="date" max={hoje} value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
      </div>
      <Campo rotulo="Observação">
        <Input value={obs} maxLength={500} onChange={(e) => setObs(e.target.value)} placeholder="opcional" />
      </Campo>
      <Erro>{erro}</Erro>
      <Botao onClick={salvar} disabled={pendente || !produto || !gramas.trim()} className="w-full">
        {pendente ? "Salvando…" : "Registrar consumo"}
      </Botao>
      <p className="text-[11px] text-faint">Sai do lote mais antigo, com o custo real. Não entra em faturamento nem lucro.</p>
    </div>
  );
}
