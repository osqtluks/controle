import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatBps } from "@ct/core";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { saldosEntregadores } from "@/modules/entregas/dados";
import { PagarEmProduto } from "@/modules/entregas/componentes/pagar-em-produto";
import { obterPessoa } from "@/modules/pessoas/dados";
import { margemDe } from "@/modules/pessoas/tipos";
import { listarProdutos, lotesDisponiveis } from "@/modules/produtos/dados";
import { lerRegras } from "@/modules/ajustes/dados";

export const metadata: Metadata = { title: "Pagar em produto" };

async function Form({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [p, saldos, produtos, lotes, regras] = await Promise.all([obterPessoa(id), saldosEntregadores(), listarProdutos(), lotesDisponiveis(), lerRegras()]);
  if (!p || !p.flags.includes("entregador")) notFound();
  const s = saldos.find((x) => x.pessoa_id === id);
  const bps = margemDe(p, "entregador", regras);
  return (
    <>
      <Cabecalho titulo={`Pagar ${p.nome} em produto`} sub={`Cada produto sai pelo custo real + ${formatBps(bps)}.`} voltar="/entregas" />
      <PagarEmProduto
        entregador={{ id: p.id, nome: p.nome }}
        bps={bps}
        devendo={s?.devendo_cents ?? 0}
        credito={s?.credito_cents ?? 0}
        produtos={produtos.filter((x) => x.estoque_dg > 0).map((x) => ({ id: x.id, nome: x.nome, estoque_dg: x.estoque_dg }))}
        lotes={lotes}
      />
    </>
  );
}

export default function PagarEmProdutoPage({ params }: PageProps<"/entregas/pagar/[id]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<Carregando linhas={2} />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}
