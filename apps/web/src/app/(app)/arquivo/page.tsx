import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { listarArquivo } from "@/modules/arquivo/dados";
import { moduloEscondido } from "@/lib/panico-servidor";
import { ListaArquivo } from "@/modules/arquivo/componentes/lista-arquivo";
import { vendasNaoConcluidas } from "@/modules/rascunhos/dados";
import { VendasNaoConcluidas } from "@/modules/rascunhos/componentes/vendas-nao-concluidas";

export const metadata: Metadata = { title: "Arquivo" };

async function Vendas() {
  if (await moduloEscondido("vendas")) return null;
  const itens = await vendasNaoConcluidas(true);
  if (!itens.length) return null;
  return (
    <section className="space-y-2">
      <h2 className="font-medium">Vendas não concluídas arquivadas ({itens.length})</h2>
      <VendasNaoConcluidas itens={itens} arquivadas />
    </section>
  );
}

async function Resto() {
  return (
    <section className="space-y-2">
      <h2 className="font-medium">Cadastros arquivados</h2>
      <ListaArquivo itens={await listarArquivo()} />
    </section>
  );
}

export default function ArquivoPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Cabecalho
        titulo="Arquivo"
        sub="O que saiu das listas sem ser excluído, para voltar quando quiser."
      />
      <Suspense fallback={null}>
        <Vendas />
      </Suspense>
      <Suspense fallback={<Carregando linhas={1} />}>
        <Resto />
      </Suspense>
    </div>
  );
}
