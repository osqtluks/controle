"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Snowflake, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { arquivarPessoa, desfazerExclusaoPessoa, excluirPessoa } from "../acoes";

/** Aviso com "Desfazer" (10 s), igual ao resto do sistema. */
function avisarComDesfazer(mensagem: string, desfazer: () => Promise<void>) {
  toast(mensagem, {
    duration: 10_000,
    action: {
      label: "Desfazer",
      onClick: () => toast.promise(desfazer(), { loading: "Desfazendo…", success: "Pronto, voltou como estava.", error: (e: Error) => e.message }),
    },
  });
}

const botao = "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm disabled:opacity-50";

/** Botões "Arquivar/Desarquivar" e "Excluir" na página da pessoa. */
export function ArquivarExcluir({ id, nome, arquivada }: { id: string; nome: string; arquivada: boolean }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [confirmar, setConfirmar] = useState(false);

  function alternarGelo() {
    iniciar(async () => {
      try {
        await arquivarPessoa(id, !arquivada);
        if (arquivada) toast.success(`${nome} voltou para a lista.`);
        else avisarComDesfazer(`${nome} foi arquivada (no gelo).`, () => arquivarPessoa(id, false));
      } catch (e) {
        toast.error((e as Error).message);
      }
    });
  }

  function excluir() {
    iniciar(async () => {
      const r = await excluirPessoa(id);
      if ("erro" in r) {
        toast.error(r.erro);
        setConfirmar(false);
        return;
      }
      avisarComDesfazer(`${nome} foi excluída.`, async () => {
        await desfazerExclusaoPessoa(r.exclusao);
        router.push(`/pessoas/${id}`);
      });
      router.push("/pessoas");
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={alternarGelo}
        disabled={pendente}
        title={arquivada ? "Voltar para a lista de pessoas" : "Tirar das listas sem excluir. Fica na lista de arquivadas."}
        className={`${botao} border-sky-500/30 text-sky-300 hover:bg-sky-500/10`}
      >
        <Snowflake size={15} /> {arquivada ? "Desarquivar" : "Arquivar"}
      </button>
      {confirmar ? (
        <span className="inline-flex items-center gap-1">
          <button type="button" onClick={excluir} disabled={pendente} className={`${botao} border-red-500/50 bg-red-500/15 font-semibold text-red-300`}>
            <Trash2 size={15} /> {pendente ? "Excluindo…" : "Confirmar exclusão"}
          </button>
          <button type="button" onClick={() => setConfirmar(false)} disabled={pendente} className={`${botao} border-line text-muted`}>
            Cancelar
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmar(true)}
          disabled={pendente}
          title="Some de tudo. Vendas e contas antigas continuam. Dá para desfazer em Histórico de exclusões."
          className={`${botao} border-red-500/30 text-red-300 hover:bg-red-500/10`}
        >
          <Trash2 size={15} /> Excluir
        </button>
      )}
    </>
  );
}

/** Botão discreto (bonequinho) que abre a lista de pessoas arquivadas. */
export function BotaoArquivadas({ pessoas }: { pessoas: { id: string; nome: string; apelido: string | null }[] }) {
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  function desarquivar(id: string, nome: string) {
    iniciar(async () => {
      try {
        await arquivarPessoa(id, false);
        avisarComDesfazer(`${nome} voltou para a lista.`, () => arquivarPessoa(id, true));
      } catch (e) {
        toast.error((e as Error).message);
      }
    });
  }

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-label={`Pessoas arquivadas (${pessoas.length})`}
        aria-expanded={aberto}
        title="Pessoas arquivadas"
        className="relative grid size-9 place-items-center rounded-full border border-line bg-card text-muted hover:text-fg"
      >
        <UserRound size={17} />
        {pessoas.length > 0 && (
          <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-sky-500/80 px-1 text-[10px] font-semibold leading-4 text-black">
            {pessoas.length}
          </span>
        )}
      </button>
      {aberto && (
        <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-line bg-bg p-2 shadow-2xl shadow-black/60">
          <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold text-sky-300">
            <Snowflake size={13} /> Arquivadas (no gelo)
          </div>
          {pessoas.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted">Ninguém arquivado. Para arquivar, abra a pessoa e toque em “Arquivar”.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {pessoas.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-hover">
                  <Link href={`/pessoas/${p.id}`} className="min-w-0 truncate text-sm hover:underline" onClick={() => setAberto(false)}>
                    {p.nome}
                    {p.apelido && <span className="text-muted"> “{p.apelido}”</span>}
                  </Link>
                  <button
                    type="button"
                    onClick={() => desarquivar(p.id, p.nome)}
                    disabled={pendente}
                    className="shrink-0 rounded-md border border-line px-2 py-1 text-xs text-muted hover:text-fg disabled:opacity-50"
                  >
                    Desarquivar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
