import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { FileUp } from "lucide-react";
import { resumir } from "@ct/core";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { hojeISO } from "@/lib/datas";
import { dadosFinancas } from "@/modules/financas/dados";
import { PainelFinancas } from "@/modules/financas/componentes/painel-financas";
import { vendasDoPeriodo } from "@/modules/relatorios/dados";
import { emPanico } from "@/lib/panico-servidor";

export const metadata: Metadata = { title: "Finanças" };

async function Conteudo() {
  await connection();
  const hoje = hojeISO();
  // Modo pânico: nada do negócio aqui (nem é calculado).
  const panico = await emPanico();
  const [d, vendas] = await Promise.all([dadosFinancas(), panico ? null : vendasDoPeriodo(`${hoje.slice(0, 7)}-01`, hoje)]);
  return <PainelFinancas {...d} hoje={hoje} lucroNegocioMes={vendas ? resumir(vendas).lucroCents : null} />;
}

export default function FinancasPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho
        titulo="Finanças"
        sub="Seu dinheiro pessoal: carteiras, gastos por categoria, orçamento e balanço."
        acoes={
          <Link href="/financas/importar" className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2.5 text-sm text-muted hover:text-fg">
            <FileUp size={15} /> Importar extrato
          </Link>
        }
      />
      <Suspense fallback={<Carregando linhas={3} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
