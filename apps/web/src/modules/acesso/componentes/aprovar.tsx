"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Monitor, ShieldCheck, Smartphone } from "lucide-react";
import { aprovar, verPedido } from "../acoes";

type Pedido = { aparelho: string | null; ip: string | null; pedido_em: string; pc_minutos: number; conta: string | null };

const duracao = (m: number) => (m % 60 === 0 ? `${m / 60} hora${m === 60 ? "" : "s"}` : `${m} minutos`);

export function Aprovar({ codigo, souCelular }: { codigo: string; souCelular: boolean }) {
  const router = useRouter();
  const [p, setP] = useState<Pedido | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  useEffect(() => {
    void verPedido(codigo).then((r) => ("erro" in r ? setErro(r.erro) : setP(r)));
  }, [codigo]);

  if (!souCelular)
    return <p className="rounded-xl border border-line bg-card p-4 text-sm text-muted">Só o celular principal libera outros aparelhos. Abra este link nele.</p>;
  if (erro) return <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{erro}</p>;
  if (feito)
    return (
      <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
        <p className="flex items-center gap-2 font-medium">
          <ShieldCheck size={18} /> {feito}
        </p>
        <button type="button" onClick={() => router.push("/seguranca")} className="text-xs underline">
          Ver aparelhos conectados
        </button>
      </div>
    );
  if (!p) return <div className="h-40 animate-pulse rounded-xl border border-line bg-card" />;

  const liberar = (tipo: "pc" | "celular") =>
    iniciar(async () => {
      const r = await aprovar(codigo, tipo);
      if ("erro" in r) return setErro(r.erro);
      setFeito(tipo === "pc" ? `Liberado por ${duracao(p.pc_minutos)}.` : "Agora é um celular de confiança (sem prazo).");
    });

  return (
    <div className="space-y-4 rounded-xl border border-line bg-card p-4">
      <div>
        <div className="text-xs text-faint">Pedido de acesso</div>
        <div className="text-lg font-semibold">{p.aparelho ?? "Aparelho desconhecido"}</div>
        <div className="text-xs text-muted">Conta: {p.conta ? `sessão “${p.conta}”` : "principal"}</div>
        <div className="text-xs text-muted">
          {p.ip ? `IP ${p.ip} · ` : ""}às {new Date(p.pedido_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
        </div>
      </div>
      <p className="text-xs text-orange-200/90">Só libere se foi você que abriu o Controle nesse aparelho agora.</p>
      <div className="grid gap-2">
        <button
          type="button"
          disabled={pendente}
          onClick={() => liberar("pc")}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-black disabled:opacity-50"
        >
          <Monitor size={16} /> Liberar por {duracao(p.pc_minutos)}
        </button>
        <button
          type="button"
          disabled={pendente}
          onClick={() => {
            if (confirm("Tornar esse aparelho um celular de confiança?\n\nEle fica liberado sem prazo e também poderá liberar outros aparelhos.")) liberar("celular");
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-line px-4 py-2.5 text-sm text-muted hover:text-fg disabled:opacity-50"
        >
          <Smartphone size={16} /> É outro celular meu (sem prazo)
        </button>
        <button type="button" onClick={() => router.push("/seguranca")} className="py-2 text-sm text-red-300">
          Não fui eu, recusar
        </button>
      </div>
    </div>
  );
}
