import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { situacaoAcesso } from "@/modules/acesso/dados";
import { Aprovar } from "@/modules/acesso/componentes/aprovar";

export const metadata: Metadata = { title: "Liberar aparelho" };

async function Conteudo({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  await connection();
  const [s, sp] = await Promise.all([situacaoAcesso(), searchParams]);
  const c = sp.c && /^[0-9a-f]{32,80}$/.test(sp.c) ? sp.c : null;
  if (!c) return <p className="text-sm text-muted">QR inválido. Gere um novo no outro aparelho.</p>;
  return <Aprovar codigo={c} souCelular={!!s?.configurado && s.tipo === "celular"} />;
}

export default function AprovarPage({ searchParams }: PageProps<"/aprovar">) {
  return (
    <div className="mx-auto max-w-md">
      <Cabecalho titulo="Liberar aparelho" voltar="/seguranca" />
      <Suspense fallback={<Carregando linhas={2} />}>
        <Conteudo searchParams={searchParams as Promise<{ c?: string }>} />
      </Suspense>
    </div>
  );
}
