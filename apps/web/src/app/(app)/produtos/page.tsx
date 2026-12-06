import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Tags } from "lucide-react";
import { Cabecalho, Carregando, linkBotao } from "@/components/ui/pagina";
import { listarProdutos } from "@/modules/produtos/dados";
import { desempenhoDosProdutos } from "@/modules/vendas/dados";
import { ListaProdutos } from "@/modules/produtos/componentes/lista";

export const metadata: Metadata = { title: "Produtos" };

async function Lista() {
  const [lista, desemp] = await Promise.all([listarProdutos(true), desempenhoDosProdutos()]); // inclui a Lixeira
  const produtos = lista.map((p) => {
    const d = desemp.get(p.id);
    return { ...p, faturado_cents: d?.faturado_cents ?? 0, lucro_real_cents: d ? d.faturado_cents - d.custo_vendido_cents : 0 };
  });
  if (!produtos.length)
    return (
      <div className="rounded-xl border border-dashed border-line p-10 text-center">
        <p className="font-medium">Nenhum produto ainda</p>
        <p className="mb-4 text-sm text-muted">Cadastre o primeiro e depois dê entrada no estoque.</p>
        <Link href="/produtos/novo" className={linkBotao}>
          <Plus size={16} /> Novo produto
        </Link>
      </div>
    );
  return <ListaProdutos produtos={produtos} />;
}

export default function ProdutosPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho
        titulo="Produtos"
        sub="Estoque em gramas, níveis de alerta e custo real por lote."
        acoes={
          <>
            <Link href="/produtos/organizar" className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-2 text-sm text-muted hover:text-fg">
              <Tags size={16} /> Listas e categorias
            </Link>
            <Link href="/produtos/novo" className={linkBotao}>
              <Plus size={16} /> Novo
            </Link>
          </>
        }
      />
      <Suspense fallback={<Carregando />}>
        <Lista />
      </Suspense>
    </div>
  );
}
