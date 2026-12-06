import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Download, History, LogOut, MonitorSmartphone } from "lucide-react";
import { Cabecalho, Carregando, linkBotaoSec, Secao } from "@/components/ui/pagina";
import { formatData, FUSO } from "@/lib/datas";
import { sair } from "@/app/login/actions";
import { sairDeTodos } from "@/modules/ajustes/acoes";
import { contaAtual, lerAvisosCompletos, lerRegras, ultimoBackup, usoArmazenamento } from "@/modules/ajustes/dados";
import { AjustesRegras } from "@/modules/ajustes/componentes/regras";
import { AjustesAparencia } from "@/modules/ajustes/componentes/aparencia";
import { AjustesPanico } from "@/modules/ajustes/componentes/panico";
import { AjustesArmazenamento } from "@/modules/ajustes/componentes/armazenamento";
import { AjustesAvisos } from "@/modules/ajustes/componentes/avisos";
import { LinhaAjuste } from "@/modules/ajustes/componentes/controles";
import { AtivarAvisos } from "@/modules/entregas/componentes/ativar-avisos";

export const metadata: Metadata = { title: "Ajustes" };

const dia = (iso: string | null) => (iso ? formatData(new Date(iso).toLocaleDateString("en-CA", { timeZone: FUSO })) : "—");

async function Avisos() {
  await connection();
  return <AjustesAvisos inicial={await lerAvisosCompletos()} />;
}

async function Regras() {
  await connection();
  return <AjustesRegras inicial={await lerRegras()} />;
}

async function Armazenamento() {
  await connection();
  return <AjustesArmazenamento uso={await usoArmazenamento()} />;
}

async function UltimoBackup() {
  await connection();
  const u = await ultimoBackup();
  return <>{u ? `Último backup: ${dia(u)}.` : "Você ainda não baixou nenhum backup."}</>;
}

async function Conta() {
  await connection();
  const c = await contaAtual();
  return (
    <div className="divide-y divide-line">
      <LinhaAjuste titulo="E-mail de acesso" descricao={c.email ?? "—"} />
      <LinhaAjuste titulo="Conta criada em" descricao={`${dia(c.criadaEm)} · último acesso ${dia(c.ultimoAcesso)}`} />
      <LinhaAjuste titulo="Sair deste aparelho">
        <form action={sair}>
          <button className={linkBotaoSec}>
            <LogOut size={15} /> Sair
          </button>
        </form>
      </LinhaAjuste>
      <LinhaAjuste titulo="Sair de todos os aparelhos" descricao="Use se perdeu o celular ou entrou no computador de alguém. Vai pedir a senha de novo em todo lugar.">
        <form action={sairDeTodos}>
          <button className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 px-4 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-500/10">
            <MonitorSmartphone size={15} /> Sair de todos
          </button>
        </form>
      </LinhaAjuste>
    </div>
  );
}

export default function AjustesPage() {
  const versao = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Cabecalho titulo="Ajustes" sub="Aparência, avisos, regras de venda, armazenamento, backup e conta." />

      <Secao titulo="Aparência">
        <AjustesAparencia />
      </Secao>

      {/* Some junto quando o pânico está ligado (ninguém vê que ele existe). */}
      <div data-sem-panico>
        <Secao titulo="Modo pânico">
          <AjustesPanico />
        </Secao>
      </div>

      <Secao titulo="Avisos">
        <div className="mb-1 border-b border-line pb-3">
          <AtivarAvisos />
        </div>
        <Suspense fallback={<Carregando linhas={3} />}>
          <Avisos />
        </Suspense>
      </Secao>

      <Secao titulo="Regras de venda">
        <Suspense fallback={<Carregando linhas={3} />}>
          <Regras />
        </Suspense>
      </Secao>

      <Secao titulo="Armazenamento">
        <Suspense fallback={<Carregando linhas={3} />}>
          <Armazenamento />
        </Suspense>
      </Secao>

      <Secao titulo="Dados e backup">
        <div className="divide-y divide-line">
          <LinhaAjuste titulo="Baixar backup" descricao={
              <>
                Um arquivo com tudo que é seu: vendas, estoque, pessoas, contas, finanças, cultivo e histórico. Guarde num lugar seguro: tem dados dos seus clientes.{" "}
                <Suspense fallback={null}>
                  <UltimoBackup />
                </Suspense>
              </>
            }
          >
            {/* Link comum (não <Link>): é um download, não uma página. */}
            <a href="/api/backup" download className={linkBotaoSec}>
              <Download size={15} /> Baixar backup
            </a>
          </LinhaAjuste>
          <LinhaAjuste titulo="Histórico de exclusões" descricao="Tudo que foi excluído ou cancelado, com o botão para voltar como estava.">
            <Link href="/exclusoes" className={linkBotaoSec}>
              <History size={15} /> Abrir
            </Link>
          </LinhaAjuste>
        </div>
      </Secao>

      <Secao titulo="Conta">
        <Suspense fallback={<Carregando linhas={2} />}>
          <Conta />
        </Suspense>
      </Secao>

      <p className="pb-4 text-center text-[11px] text-faint">Controle · versão {versao}</p>
    </div>
  );
}
