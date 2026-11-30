import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho, Carregando, Secao } from "@/components/ui/pagina";
import { listarEntregadores, listarEntregas, saldosEntregadores } from "@/modules/entregas/dados";
import { AtivarAvisos } from "@/modules/entregas/componentes/ativar-avisos";
import { ConfirmarEntrega } from "@/modules/entregas/componentes/confirmar-entrega";
import { ListaEntregas } from "@/modules/entregas/componentes/lista-entregas";
import { SaldosEntregadores } from "@/modules/entregas/componentes/saldos-entregadores";

export const metadata: Metadata = { title: "Entregas" };

async function Conteudo() {
  const [entregas, saldos, entregadores] = await Promise.all([listarEntregas(), saldosEntregadores(), listarEntregadores()]);
  const pendentes = entregas.filter((e) => e.status === "pendente").sort((a, b) => a.created_at.localeCompare(b.created_at));
  const feitas = entregas.filter((e) => e.status === "feita");
  return (
    <div className="space-y-6">
      <Secao titulo={`Pendentes (${pendentes.length})`} acoes={<AtivarAvisos />}>
        {pendentes.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma entrega ou retirada esperando. 👌</p>
        ) : (
          <div className="space-y-2">
            {pendentes.map((e) => (
              <ConfirmarEntrega key={e.id} e={e} entregadores={entregadores} />
            ))}
          </div>
        )}
      </Secao>
      <section className="space-y-2">
        <h2 className="text-sm font-medium text-muted">Entregadores</h2>
        <SaldosEntregadores saldos={saldos} />
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-medium text-muted">Feitas</h2>
        <ListaEntregas entregas={feitas} />
      </section>
    </div>
  );
}

export default function EntregasPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho titulo="Entregas" sub="Retiradas e entregas: confirme, avalie e acerte com os entregadores." />
      <Suspense fallback={<Carregando linhas={3} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
