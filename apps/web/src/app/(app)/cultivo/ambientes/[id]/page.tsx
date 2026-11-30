import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { FASES } from "@ct/core";
import { Cabecalho, Carregando, Secao } from "@/components/ui/pagina";
import { listarPlantas, listarRegistros, obterAmbiente } from "@/modules/cultivo/dados";
import { Desenhista } from "@/modules/cultivo/componentes/desenhista";
import { Diario } from "@/modules/cultivo/componentes/diario";
import { EditarAmbienteBotao } from "@/modules/cultivo/componentes/editar-ambiente";
import { FormRegistro } from "@/modules/cultivo/componentes/form-registro";
import { TIPO_AMBIENTE } from "@/modules/cultivo/tipos";

export const metadata: Metadata = { title: "Ambiente" };

async function Detalhe({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const a = await obterAmbiente(id);
  if (!a) notFound();
  const todas = await listarPlantas();
  const plantas = todas.filter((p) => p.ambiente_id === a.id && !p.arquivada && p.fase !== "finalizada");
  const registros = await listarRegistros({ ambienteId: a.id });
  // diário do ambiente + das plantas dele
  const dasPlantas = (await Promise.all(plantas.map((p) => listarRegistros({ plantaId: p.id })))).flat();
  const diario = [...registros, ...dasPlantas].sort((x, y) => y.em.localeCompare(x.em));
  const nomes = Object.fromEntries(plantas.map((p) => [p.id, p.nome]));

  return (
    <>
      <Cabecalho
        titulo={a.nome}
        sub={[TIPO_AMBIENTE[a.tipo], a.altura_cm ? `${a.altura_cm} cm de altura` : null, a.luz, a.luz_watts ? `${a.luz_watts} W` : null].filter(Boolean).join(" · ")}
        voltar="/cultivo"
        acoes={<EditarAmbienteBotao ambiente={a} />}
      />
      <Desenhista ambienteId={a.id} formasIniciais={a.formas} plantas={plantas} alturaCm={a.altura_cm} luzWatts={a.luz_watts} />

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <Secao titulo="Diário do ambiente">
          <Diario registros={diario} nomes={nomes} />
        </Secao>
        <aside className="space-y-4">
          <Secao titulo="Registrar">
            <FormRegistro plantas={plantas.map((p) => ({ id: p.id, nome: p.nome }))} ambienteId={a.id} fase={plantas[0]?.fase} />
          </Secao>
          <Secao titulo="Plantas aqui">
            {plantas.length === 0 ? (
              <p className="text-sm text-muted">Nenhuma.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {plantas.map((p) => (
                  <li key={p.id}>
                    <Link href={`/cultivo/plantas/${p.id}`} className="hover:underline">
                      {FASES.find((f) => f.id === p.fase)?.emoji} {p.nome}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Secao>
        </aside>
      </div>
    </>
  );
}

export default function AmbientePage({ params }: PageProps<"/cultivo/ambientes/[id]">) {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense fallback={<Carregando linhas={2} />}>
        <Detalhe params={params} />
      </Suspense>
    </div>
  );
}
