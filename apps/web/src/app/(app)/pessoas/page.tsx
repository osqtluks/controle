import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Cabecalho, Carregando, Secao } from "@/components/ui/pagina";
import { hojeISO } from "@/lib/datas";
import { listarArquivadas, resumosDePessoas } from "@/modules/pessoas/dados";
import { BotaoArquivadas } from "@/modules/pessoas/componentes/arquivar-excluir";
import { FormPessoa } from "@/modules/pessoas/componentes/form-pessoa";
import { lerRegras } from "@/modules/ajustes/dados";
import { ListaPessoas } from "@/modules/pessoas/componentes/lista-pessoas";

export const metadata: Metadata = { title: "Pessoas" };

async function Conteudo() {
  await connection();
  const hoje = hojeISO();
  const [pessoas, regras] = await Promise.all([resumosDePessoas(hoje), lerRegras()]);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <ListaPessoas pessoas={pessoas} hoje={hoje} />
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <Secao titulo="Nova pessoa">
          <FormPessoa pessoas={pessoas.map((p) => ({ id: p.id, nome: p.nome }))} hoje={hoje} compacto margens={{ colaborador: regras.margemColaboradorBps, entregador: regras.margemEntregadorBps }} />
        </Secao>
      </aside>
    </div>
  );
}

async function Arquivadas() {
  await connection();
  return <BotaoArquivadas pessoas={await listarArquivadas()} />;
}

export default function PessoasPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho
        titulo="Pessoas"
        sub="Clientes e fornecedores: compras, conquistas, brindes e indicações."
        acoes={
          <Suspense fallback={null}>
            <Arquivadas />
          </Suspense>
        }
      />
      <Suspense fallback={<Carregando linhas={4} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
