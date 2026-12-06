import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { listarProdutos } from "@/modules/produtos/dados";
import { lerGrupos } from "@/modules/grupos/dados";
import { Organizar } from "@/modules/grupos/componentes/organizar";

export const metadata: Metadata = { title: "Listas e categorias" };

async function Conteudo() {
  const [produtos, grupos] = await Promise.all([listarProdutos(), lerGrupos()]);
  return (
    <Organizar
      produtos={produtos.map((p) => ({ id: p.id, nome: p.nome, categoria: p.categoria, foto_url: p.foto_url }))}
      grupos={grupos}
    />
  );
}

export default function OrganizarPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <Cabecalho
        titulo="Listas e categorias"
        sub="Organize os produtos arrastando. Depois filtre por elas no Menu e na Nova venda."
        voltar="/produtos"
      />
      <Suspense fallback={<Carregando />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
