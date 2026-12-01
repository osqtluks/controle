import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { createClient } from "@/lib/supabase/server";
import { listarPessoas } from "@/modules/pessoas/dados";
import { listarProdutos } from "@/modules/produtos/dados";
import { listarPromocoes } from "@/modules/promocoes/dados";
import { ListaPromocoes } from "@/modules/promocoes/componentes/lista-promocoes";

export const metadata: Metadata = { title: "Promoções" };

async function Conteudo() {
  await connection();
  const sb = await createClient();
  const [promocoes, produtos, pessoas, { data: usosLinhas }] = await Promise.all([
    listarPromocoes(),
    listarProdutos(),
    listarPessoas("clientes"),
    sb.from("promocoes_usos").select("promocao_id, usos, desconto_cents"),
  ]);
  const usos: Record<string, { total: number; desconto: number }> = {};
  for (const u of (usosLinhas ?? []) as { promocao_id: string; usos: number; desconto_cents: number }[]) {
    const x = (usos[u.promocao_id] ??= { total: 0, desconto: 0 });
    x.total += u.usos;
    x.desconto += Number(u.desconto_cents);
  }
  const categorias = [...new Set(produtos.map((p) => p.categoria).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return (
    <ListaPromocoes
      promocoes={promocoes}
      usos={usos}
      produtos={produtos.map((p) => ({ id: p.id, nome: p.nome }))}
      categorias={categorias}
      pessoas={pessoas.map((p) => ({ id: p.id, nome: p.nome }))}
    />
  );
}

export default function PromocoesPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <Cabecalho titulo="Promoções" sub="Descontos automáticos por produto, categoria, pedido ou frete, com agenda, público e limites." />
      <Suspense fallback={<Carregando linhas={3} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
