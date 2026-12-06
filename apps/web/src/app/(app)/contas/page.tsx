import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { Cabecalho, Carregando, linkBotao } from "@/components/ui/pagina";
import { listarContas } from "@/modules/contas/dados";
import { ListaContas } from "@/modules/contas/componentes/lista-contas";
import { emPanico } from "@/lib/panico-servidor";
import { listarPessoas } from "@/modules/pessoas/dados";

export const metadata: Metadata = { title: "Contas" };

async function Lista({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const [contas, pessoas, sp, panico] = await Promise.all([listarContas(), listarPessoas(), searchParams, emPanico()]);
  const tipo = sp.tipo === "pagar" || sp.tipo === "receber" ? sp.tipo : "todas";
  return <ListaContas key={tipo} tipoInicial={tipo} mostrarMarca={!panico} contas={contas} pessoas={pessoas.map((p) => ({ id: p.id, nome: p.nome }))} />;
}

export default function ContasPage({ searchParams }: PageProps<"/contas">) {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho
        titulo="Contas"
        sub="O que te devem e o que você deve."
        acoes={
          <Link href="/contas/nova" className={linkBotao}>
            <Plus size={16} /> Nova conta
          </Link>
        }
      />
      <Suspense fallback={<Carregando linhas={2} />}>
        <Lista searchParams={searchParams as Promise<{ tipo?: string }>} />
      </Suspense>
    </div>
  );
}
