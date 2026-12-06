import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { listarAparelhos, situacaoAcesso } from "@/modules/acesso/dados";
import { PainelSeguranca } from "@/modules/acesso/componentes/painel-seguranca";

export const metadata: Metadata = { title: "Segurança" };

async function Conteudo() {
  await connection();
  const [s, a] = await Promise.all([situacaoAcesso(), listarAparelhos()]);
  if (!s) return <p className="text-sm text-muted">Não consegui ler a situação deste aparelho.</p>;
  return <PainelSeguranca s={s} aparelhos={a.aparelhos} este={a.este} codigosRestantes={a.codigosRestantes} />;
}

export default function SegurancaPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <Cabecalho titulo="Segurança" sub="Celular principal, QR para liberar outros aparelhos e senha rápida." />
      <Suspense fallback={<Carregando linhas={3} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
