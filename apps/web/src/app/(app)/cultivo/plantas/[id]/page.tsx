import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { FASES, semanaDe } from "@ct/core";
import { Cabecalho, Carregando, Secao } from "@/components/ui/pagina";
import { formatData, hojeISO } from "@/lib/datas";
import { listarAmbientes, listarRegistros, obterPlanta } from "@/modules/cultivo/dados";
import { EditarPlanta, LinhaFases } from "@/modules/cultivo/componentes/controles";
import { Diario } from "@/modules/cultivo/componentes/diario";
import { FormRegistro } from "@/modules/cultivo/componentes/form-registro";

export const metadata: Metadata = { title: "Planta" };

async function Detalhe({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const hoje = hojeISO();
  const p = await obterPlanta(id);
  if (!p) notFound();
  const [ambientes, registros] = await Promise.all([listarAmbientes(), listarRegistros({ plantaId: p.id, ambienteId: p.ambiente_id })]);
  const amb = ambientes.find((a) => a.id === p.ambiente_id);
  const vida = semanaDe(p.inicio, hoje);
  const fase = semanaDe(p.fase_desde, hoje);
  const f = FASES.find((x) => x.id === p.fase)!;
  const colheita = registros.filter((r) => r.tipo === "colheita");
  const seco = colheita.reduce((s, r) => s + (r.dados.seco_g ?? 0), 0);
  const umido = colheita.reduce((s, r) => s + (r.dados.umido_g ?? 0), 0);

  return (
    <>
      <Cabecalho
        titulo={p.nome}
        sub={[p.genetica, p.banco, p.tipo === "auto" ? "automática" : "fotoperíodo", p.origem].filter(Boolean).join(" · ")}
        voltar="/cultivo"
        acoes={<EditarPlanta planta={p} ambientes={ambientes} hoje={hoje} />}
      />
      <div className="mb-4 flex flex-wrap gap-4">
        {p.foto_url && (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária
          <img src={p.foto_url} alt={p.nome} className="size-32 rounded-xl object-cover" />
        )}
        <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["Fase", `${f.emoji} ${f.rotulo}`, `semana ${fase.semana} · dia ${fase.dias}`],
            ["Vida", `dia ${vida.dias}`, `semana ${vida.semana} · desde ${formatData(p.inicio)}`],
            ["Ambiente", amb?.nome ?? "—", [p.vaso_litros ? `vaso ${p.vaso_litros.toLocaleString("pt-BR")} L` : null, p.substrato].filter(Boolean).join(" · ")],
            ["Colheita", seco ? `${seco.toLocaleString("pt-BR")} g secos` : umido ? `${umido.toLocaleString("pt-BR")} g úmidos` : "—", "não vai para o estoque"],
          ].map(([r, v, s]) => (
            <div key={r} className="rounded-xl border border-line bg-card p-3">
              <div className="text-[11px] text-faint">{r}</div>
              <div className="truncate font-semibold">{v}</div>
              {s && <div className="truncate text-[11px] text-muted">{s}</div>}
            </div>
          ))}
        </div>
      </div>
      <div className="mb-4">
        <LinhaFases plantaId={p.id} fase={p.fase} hoje={hoje} />
      </div>
      {p.notas && <p className="mb-4 whitespace-pre-line rounded-xl border border-line bg-card p-3 text-sm text-muted">{p.notas}</p>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <Secao titulo="Diário">
          <Diario registros={registros} />
        </Secao>
        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Secao titulo="Registrar">
            <FormRegistro plantas={[{ id: p.id, nome: p.nome }]} fixa={p.id} fase={p.fase} />
          </Secao>
          {amb && (
            <Link href={`/cultivo/ambientes/${amb.id}`} className="block text-xs text-accent hover:underline">
              Ver ambiente {amb.nome} →
            </Link>
          )}
        </aside>
      </div>
    </>
  );
}

export default function PlantaPage({ params }: PageProps<"/cultivo/plantas/[id]">) {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense fallback={<Carregando linhas={3} />}>
        <Detalhe params={params} />
      </Suspense>
    </div>
  );
}
