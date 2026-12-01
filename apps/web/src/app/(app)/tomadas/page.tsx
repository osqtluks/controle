import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { listarAmbientes } from "@/modules/cultivo/dados";
import { lerConexao, listarTomadas } from "@/modules/tomadas/dados";
import { PainelTomadas } from "@/modules/tomadas/componentes/painel-tomadas";

export const metadata: Metadata = { title: "Tomadas" };

async function Conteudo() {
  await connection();
  const [tomadas, conexao, ambientes] = await Promise.all([listarTomadas(), lerConexao(), listarAmbientes()]);
  return (
    <PainelTomadas
      tomadas={tomadas}
      conexao={conexao}
      ambientes={ambientes.filter((a) => !a.arquivado).map((a) => ({ id: a.id, nome: a.nome }))}
    />
  );
}

export default function TomadasPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <Cabecalho titulo="Tomadas" sub="Liga e desliga das tomadas inteligentes (Coibeu e outras do app Smart Life/Tuya)." />
      <Suspense fallback={<Carregando linhas={3} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
