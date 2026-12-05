import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho, Carregando, Secao } from "@/components/ui/pagina";
import { listarConsumos } from "@/modules/consumo/dados";
import { FormConsumo } from "@/modules/consumo/componentes/form-consumo";
import { ListaConsumos } from "@/modules/consumo/componentes/lista-consumos";
import { listarProdutos } from "@/modules/produtos/dados";

export const metadata: Metadata = { title: "Consumo" };

async function Form() {
  const produtos = await listarProdutos();
  return <FormConsumo produtos={produtos.map((p) => ({ id: p.id, nome: p.nome, estoque_dg: p.estoque_dg }))} />;
}

async function Lista() {
  return <ListaConsumos consumos={await listarConsumos()} />;
}

export default function ConsumoPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho titulo="Consumo" sub="O que você mesmo usou do estoque. Sai do lote mais antigo, fora de vendas e lucro." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <Suspense fallback={<Carregando linhas={3} />}>
            <Lista />
          </Suspense>
        </div>
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <Secao titulo="Registrar consumo">
            <Suspense fallback={<div className="h-72 animate-pulse rounded-lg bg-bg/40" />}>
              <Form />
            </Suspense>
          </Secao>
        </aside>
      </div>
    </div>
  );
}
