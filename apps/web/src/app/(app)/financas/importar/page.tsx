import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { dadosImportacao } from "@/modules/financas/importar";
import { ImportarExtrato } from "@/modules/financas/componentes/importar-extrato";

export const metadata: Metadata = { title: "Importar extrato" };

async function Conteudo() {
  await connection();
  return <ImportarExtrato {...await dadosImportacao()} />;
}

export default function ImportarPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho
        titulo="Importar extrato"
        sub="CSV do Nubank (conta ou cartão): revise linha por linha, abata Pix de clientes nas contas e lance o resto em Finanças."
        voltar="/financas"
      />
      <Suspense fallback={<Carregando linhas={3} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
