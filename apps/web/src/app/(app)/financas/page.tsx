import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { resumir } from "@ct/core";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { hojeISO } from "@/lib/datas";
import { dadosFinancas } from "@/modules/financas/dados";
import { PainelFinancas } from "@/modules/financas/componentes/painel-financas";
import { vendasDoPeriodo } from "@/modules/relatorios/dados";

export const metadata: Metadata = { title: "Finanças" };

async function Conteudo() {
  await connection();
  const hoje = hojeISO();
  const [d, vendas] = await Promise.all([dadosFinancas(), vendasDoPeriodo(`${hoje.slice(0, 7)}-01`, hoje)]);
  return <PainelFinancas {...d} hoje={hoje} lucroNegocioMes={resumir(vendas).lucroCents} />;
}

export default function FinancasPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho titulo="Finanças" sub="Seu dinheiro pessoal: carteiras, gastos por categoria, orçamento e balanço." />
      <Suspense fallback={<Carregando linhas={3} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
