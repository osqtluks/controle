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
import { situacaoPanico } from "@/lib/panico-servidor";
import { AjustesArmazenamento } from "@/modules/ajustes/componentes/armazenamento";
import { AjustesAvisos } from "@/modules/ajustes/componentes/avisos";
import { LinhaAjuste } from "@/modules/ajustes/componentes/controles";
import { AtivarAvisos } from "@/modules/entregas/componentes/ativar-avisos";

export const metadata: Metadata = { title: "Ajustes" };

const dia = (iso: string | null) => (iso ? formatData(new Date(iso).toLocaleDateString("en-CA", { timeZone: FUSO })) : "—");

async function Avisos({ mostrar }: { mostrar: { entregas: boolean; lembretes: boolean; resumo: boolean; tomadas: boolean } }) {
  await connection();
  return <AjustesAvisos inicial={await lerAvisosCompletos()} mostrar={mostrar} />;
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

async function CorpoAjustes() {
  // Modo pânico: some tudo que denuncia um módulo escondido (e o próprio pânico).
  const pan = await situacaoPanico();
  const fica = (m: string) => !(pan.ativo && pan.somem.has(m));
  const assuntos = ["aparência", "avisos", fica("vendas") && "regras de venda", !pan.ativo && "armazenamento", !pan.ativo && "backup", "conta"].filter(Boolean).join(", ");
  const versao = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Cabecalho titulo="Ajustes" sub={assuntos.charAt(0).toUpperCase() + assuntos.slice(1) + "."} />

      <Secao titulo="Aparência">
        <AjustesAparencia />
      </Secao>

      {/* Some junto quando o pânico está ligado (ninguém vê que ele existe). */}
      {!pan.ativo && (
        <div data-sem-panico>
          <Secao titulo="Modo pânico">
            <AjustesPanico />
          </Secao>
        </div>
      )}

      <Secao titulo="Avisos">
        <div className="mb-1 border-b border-line pb-3">
          <AtivarAvisos />
        </div>
        <Suspense fallback={<Carregando linhas={3} />}>
          <Avisos mostrar={{ entregas: fica("entregas"), lembretes: fica("calendario"), resumo: !pan.ativo, tomadas: fica("tomadas") }} />
        </Suspense>
      </Secao>

      {fica("vendas") && (
        <Secao titulo="Regras de venda">
          <Suspense fallback={<Carregando linhas={3} />}>
            <Regras />
          </Suspense>
        </Secao>
      )}

      {!pan.ativo && (
        <Secao titulo="Armazenamento">
          <Suspense fallback={<Carregando linhas={3} />}>
            <Armazenamento />
          </Suspense>
        </Secao>
      )}

      {(!pan.ativo || fica("exclusoes")) && (
      <Secao titulo={pan.ativo ? "Dados" : "Dados e backup"}>
        <div className="divide-y divide-line">
          {!pan.ativo && (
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
          )}
          {fica("exclusoes") && (
          <LinhaAjuste titulo="Histórico de exclusões" descricao="Tudo que foi excluído ou cancelado, com o botão para voltar como estava.">
            <Link href="/exclusoes" className={linkBotaoSec}>
              <History size={15} /> Abrir
            </Link>
          </LinhaAjuste>
          )}
        </div>
      </Secao>
      )}

      <Secao titulo="Conta">
        <Suspense fallback={<Carregando linhas={2} />}>
          <Conta />
        </Suspense>
      </Secao>

      <p className="pb-4 text-center text-xs text-faint">Controle · versão {versao}</p>
    </div>
  );
}

export default function AjustesPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl"><Carregando linhas={4} /></div>}>
      <CorpoAjustes />
    </Suspense>
  );
}
