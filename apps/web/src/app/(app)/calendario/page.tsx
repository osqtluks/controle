import { situacaoPanico } from "@/lib/panico-servidor";
import { CAMADAS, type Camada } from "@/modules/calendario/tipos";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { gradeDoMes } from "@ct/core";
import { Cabecalho, Carregando } from "@/components/ui/pagina";
import { hojeISO } from "@/lib/datas";
import { eventosDoPeriodo, lerAvisos } from "@/modules/calendario/dados";
import { Calendario } from "@/modules/calendario/componentes/calendario";
import { ConfigResumo } from "@/modules/calendario/componentes/config-resumo";
import { AtivarAvisos } from "@/modules/entregas/componentes/ativar-avisos";
import { listarPessoas } from "@/modules/pessoas/dados";

export const metadata: Metadata = { title: "Calendário" };

async function Conteudo({ searchParams }: { searchParams: Promise<{ mes?: string; dia?: string; novo?: string }> }) {
  await connection();
  const hoje = hojeISO();
  const sp = await searchParams;
  const dia = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : null;
  const anoMes = sp.mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes) ? sp.mes : (dia ?? hoje).slice(0, 7);
  const grade = gradeDoMes(anoMes);
  // Modo pânico: as camadas de módulos escondidos nem aparecem na legenda.
  const pan = await situacaoPanico();
  const DONO: Partial<Record<Camada, string>> = { receber: "contas", pagar: "contas", entrega: "entregas", aniversario: "pessoas", previsao: "pessoas", vendas: "vendas" };
  const camadas = CAMADAS.map((c) => c.id).filter(
    (c) => !(pan.ativo && ((DONO[c] && pan.somem.has(DONO[c]!)) || (c === "previsao" && pan.somem.has("vendas")))),
  );
  const [eventos, pessoas, avisos] = await Promise.all([
    eventosDoPeriodo(grade[0]!.data, grade.at(-1)!.data, hoje),
    listarPessoas(),
    lerAvisos(),
  ]);
  return (
    <div className="space-y-4">
      <Calendario
        key={anoMes}
        anoMes={anoMes}
        grade={grade}
        eventos={eventos}
        hoje={hoje}
        diaInicial={dia ?? (hoje.startsWith(anoMes) ? hoje : `${anoMes}-01`)}
        pessoas={pessoas.map((p) => ({ id: p.id, nome: p.nome }))}
        criarAoAbrir={sp.novo === "1"}
        camadas={camadas}
      />
      {!pan.ativo && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card p-3">
          <ConfigResumo inicial={avisos} />
          <AtivarAvisos />
        </section>
      )}
    </div>
  );
}

export default function CalendarioPage({ searchParams }: PageProps<"/calendario">) {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho titulo="Calendário" sub="Seus compromissos, vencimentos e lembretes." />
      <Suspense fallback={<Carregando linhas={2} />}>
        <Conteudo searchParams={searchParams as Promise<{ mes?: string; dia?: string; novo?: string }>} />
      </Suspense>
    </div>
  );
}
