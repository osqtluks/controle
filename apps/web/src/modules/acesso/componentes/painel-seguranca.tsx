"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, LogOut, Monitor, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { ThOrdem, useOrdenacao, type OpcaoOrdem } from "@/components/ui/ordenacao";
import { cn } from "@/lib/cn";
import { formatDataHora } from "@/lib/datas";
import { configurarPc, definirPin, desconectar, liberarPedido, tornarCelular } from "../acoes";
import type { Aparelho, Situacao } from "../tipos";
import { LerQr } from "./ler-qr";

const campo = "w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm outline-none focus:border-accent";
const PRAZOS = [15, 30, 60, 120, 240, 480, 720, 1440];
const rotPrazo = (m: number) => (m < 60 ? `${m} min` : `${m / 60} h`);

export function PainelSeguranca({ s, aparelhos, este, codigosRestantes }: { s: Situacao; aparelhos: Aparelho[]; este: string | null; codigosRestantes: number }) {
  const souCelular = s.configurado && s.tipo === "celular";
  return (
    <div className="space-y-6">
      {!s.configurado ? <Ativar /> : souCelular ? <LerQr /> : null}
      {s.configurado && (
        <>
          <Aparelhos lista={aparelhos} este={este} podeDesconectar={souCelular} />
          {souCelular && <PrazoPc atual={s.pc_minutos} />}
          <p className={cn("text-xs", codigosRestantes <= 2 ? "text-orange-300" : "text-muted")}>
            Códigos de recuperação que ainda valem: <b>{codigosRestantes}</b> de 8.
          </p>
        </>
      )}
      <SenhaRapida s={s} />
    </div>
  );
}

function Ativar() {
  const [codigos, setCodigos] = useState<string[] | null>(null);
  const [pendente, iniciar] = useTransition();
  if (codigos)
    return (
      <section className="space-y-3 rounded-xl border-2 border-amber-400/50 bg-amber-400/5 p-4">
        <h2 className="font-semibold text-amber-200">Guarde estes códigos de recuperação</h2>
        <p className="text-sm text-muted">
          Se perder este celular, um deles libera um aparelho novo. Cada um funciona <b>uma vez</b>. Anote num papel ou guarde fora do celular (eles não
          aparecem de novo).
        </p>
        <div className="grid grid-cols-2 gap-2 font-mono text-lg tracking-wider">
          {codigos.map((c) => (
            <span key={c} className="rounded-lg bg-bg px-3 py-2 text-center">
              {c}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void navigator.clipboard.writeText(codigos.join("\n")).then(() => toast.success("Copiados."))}
            className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm"
          >
            <Copy size={15} /> Copiar
          </button>
          <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black">
            Já guardei
          </button>
        </div>
      </section>
    );
  return (
    <section className="space-y-3 rounded-xl border border-line bg-card p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <ShieldOff size={18} className="text-orange-300" /> Proteção por QR desligada
      </h2>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
        <li>
          <b>Faça isto no seu celular.</b> Ele vira o aparelho principal e fica sempre logado.
        </li>
        <li>No PC (ou qualquer outro aparelho), depois do e-mail e senha aparece um QR: você lê com o celular e ele fica liberado por 1 hora (dá para mudar).</li>
        <li>Venceu o prazo, aparece o QR de novo. Do celular você vê e desconecta qualquer aparelho na hora.</li>
        <li>Mesmo que alguém descubra sua senha, sem o seu celular não vê nada.</li>
      </ul>
      <button
        type="button"
        disabled={pendente}
        onClick={() => {
          if (!confirm("Este aparelho é o seu celular?\n\nDepois disso, todo outro aparelho vai precisar do QR lido por ele.")) return;
          iniciar(async () => {
            const r = await tornarCelular();
            if ("erro" in r) return void toast.error(r.erro);
            setCodigos(r.codigos);
          });
        }}
        className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black disabled:opacity-50"
      >
        <ShieldCheck size={16} /> Este é meu celular: ativar proteção
      </button>
    </section>
  );
}

const ORDEM: OpcaoOrdem<Aparelho>[] = [
  { id: "aparelho", rotulo: "Aparelho", valor: (a) => a.aparelho ?? "" },
  { id: "conta", rotulo: "Conta", valor: (a) => a.conta ?? "" },
  { id: "tipo", rotulo: "Tipo", valor: (a) => a.tipo },
  { id: "aprovado", rotulo: "Liberado em", valor: (a) => a.aprovado_em ?? "", padrao: "desc" },
  { id: "expira", rotulo: "Vence", valor: (a) => a.expira_em ?? "9999", padrao: "desc" },
];

function Aparelhos({ lista, este, podeDesconectar }: { lista: Aparelho[]; este: string | null; podeDesconectar: boolean }) {
  const router = useRouter();
  const ord = useOrdenacao(lista, ORDEM, "aprovado");
  const [pendente, iniciar] = useTransition();
  const [agora] = useState(() => Date.now());
  const pedidos = lista.filter((a) => a.pedindo);

  // No celular principal: confere a cada 4 s se algum aparelho (de qualquer sessão) está pedindo para entrar.
  useEffect(() => {
    if (!podeDesconectar) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [podeDesconectar, router]);

  const liberar = (a: Aparelho, tipo: "pc" | "celular") =>
    iniciar(async () => {
      const r = await liberarPedido(a.session_id, tipo);
      if ("erro" in r) return void toast.error(r.erro);
      toast.success(`${a.aparelho ?? "Aparelho"} liberado.`);
    });

  return (
    <section className="space-y-2">
      {podeDesconectar && pedidos.length > 0 && (
        <div className="space-y-2 rounded-xl border-2 border-accent/50 bg-accent/5 p-3">
          <h2 className="text-sm font-semibold">Pedindo para entrar agora</h2>
          {pedidos.map((a) => (
            <div key={a.session_id} className="flex flex-wrap items-center gap-2 rounded-lg bg-card p-2.5">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{a.aparelho ?? "Aparelho"}</div>
                <div className="text-xs text-muted">
                  {a.conta ? `Sessão “${a.conta}”` : "Conta principal"}
                  {a.ip ? ` · IP ${a.ip}` : ""} · às {formatDataHora(a.pedido_em)}
                </div>
              </div>
              <button
                type="button"
                disabled={pendente}
                onClick={() => liberar(a, "pc")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-black disabled:opacity-50"
              >
                <Monitor size={15} /> Liberar
              </button>
            </div>
          ))}
          <p className="text-xs text-orange-200/90">Só libere se foi você que abriu o sistema nesse aparelho agora.</p>
        </div>
      )}
      <h2 className="text-sm font-medium text-muted">Aparelhos conectados (todas as sessões)</h2>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-card text-left">
            <tr>
              <ThOrdem rotulo="Aparelho" col="aparelho" {...ord} className="px-3 py-2" />
              <ThOrdem rotulo="Conta" col="conta" {...ord} className="px-3 py-2" />
              <ThOrdem rotulo="Tipo" col="tipo" {...ord} className="px-3 py-2" />
              <ThOrdem rotulo="Liberado em" col="aprovado" {...ord} className="px-3 py-2" />
              <ThOrdem rotulo="Vence" col="expira" {...ord} className="px-3 py-2" />
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {ord.ordenados.map((a) => {
              const vencido = a.expira_em && new Date(a.expira_em).getTime() < agora;
              return (
                <tr key={a.session_id} className={cn(vencido && "opacity-50")}>
                  <td className="px-3 py-2">
                    <div className="font-medium">
                      {a.aparelho ?? (a.tipo === "celular" ? "Celular" : "Aparelho")}
                      {a.session_id === este && <span className="ml-2 rounded-full bg-accent/20 px-1.5 py-0.5 text-xs text-accent">este</span>}
                    </div>
                    {a.ip && <div className="text-xs text-faint">IP {a.ip}</div>}
                  </td>
                  <td className="px-3 py-2 text-muted">{a.conta ?? "Principal"}</td>
                  <td className="px-3 py-2 text-muted">{a.tipo === "celular" ? "Celular (sem prazo)" : "Liberado por QR"}</td>
                  <td className="px-3 py-2 tabular-nums text-muted">{a.pedindo ? "pedindo…" : a.aprovado_em ? formatDataHora(a.aprovado_em) : "—"}</td>
                  <td className="px-3 py-2 tabular-nums text-muted">{a.expira_em ? (vencido ? "venceu" : formatDataHora(a.expira_em)) : "—"}</td>
                  <td className="px-3 py-2 text-right">
                    {(podeDesconectar || a.session_id === este) && (
                      <button
                        type="button"
                        disabled={pendente}
                        onClick={() => {
                          if (!confirm(`Desconectar ${a.aparelho ?? "este aparelho"}? Ele vai precisar de e-mail, senha e QR de novo.`)) return;
                          iniciar(async () => {
                            const r = await desconectar(a.session_id);
                            if ("erro" in r) return void toast.error(r.erro);
                            if (a.session_id === este) return window.location.replace("/login");
                            toast.success("Desconectado.");
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                      >
                        <LogOut size={13} /> Desconectar
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PrazoPc({ atual }: { atual: number }) {
  const [pendente, iniciar] = useTransition();
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">Outros aparelhos ficam liberados por</span>
      <select
        defaultValue={atual}
        disabled={pendente}
        onChange={(e) =>
          iniciar(async () => {
            const r = await configurarPc(Number(e.target.value));
            if ("erro" in r) toast.error(r.erro);
            else toast.success("Prazo salvo (vale para os próximos QR).");
          })
        }
        className="rounded-lg border border-line bg-card px-2.5 py-2 text-sm"
      >
        {(PRAZOS.includes(atual) ? PRAZOS : [...PRAZOS, atual].sort((a, b) => a - b)).map((m) => (
          <option key={m} value={m}>
            {rotPrazo(m)}
          </option>
        ))}
      </select>
    </label>
  );
}

function SenhaRapida({ s }: { s: Situacao }) {
  const [atual, setAtual] = useState("");
  const [novo, setNovo] = useState("");
  const [conf, setConf] = useState("");
  const [minutos, setMinutos] = useState(s.pin_minutos);
  const [aoAbrir, setAoAbrir] = useState(s.pin_ao_abrir);
  const [pendente, iniciar] = useTransition();
  const so = (v: string) => v.replace(/\D/g, "").slice(0, 12);

  function salvar(tirar: boolean) {
    if (!tirar && novo !== conf) return void toast.error("A confirmação não bate com a nova senha.");
    if (!tirar && !s.pin && !novo) return void toast.error("Digite a nova senha rápida.");
    iniciar(async () => {
      const r = await definirPin({ atual, novo, minutos, aoAbrir, tirar });
      if ("erro" in r) return void toast.error(r.erro);
      setAtual("");
      setNovo("");
      setConf("");
      toast.success(tirar ? "Senha rápida desligada." : "Senha rápida salva.");
    });
  }

  return (
    <section className="space-y-3 rounded-xl border border-line bg-card p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <KeyRound size={17} className="text-accent" /> Senha rápida {s.pin ? <span className="text-xs font-normal text-emerald-400">ligada</span> : <span className="text-xs font-normal text-faint">desligada</span>}
      </h2>
      <p className="text-xs text-muted">
        Só números (4 a 12). Pedida em qualquer aparelho ao abrir o app e depois de um tempo parado. Fica guardada só como código embaralhado (bcrypt) no
        banco, nunca no aparelho nem em arquivo; nem quem administra o banco consegue ler. 5 erros seguidos: espera 5 min. 10 erros: o aparelho é
        desconectado.
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {s.pin && <input type="password" inputMode="numeric" placeholder="Senha atual" value={atual} onChange={(e) => setAtual(so(e.target.value))} className={campo} />}
        <input type="password" inputMode="numeric" placeholder={s.pin ? "Nova (vazio = manter)" : "Nova senha rápida"} value={novo} onChange={(e) => setNovo(so(e.target.value))} className={campo} />
        <input type="password" inputMode="numeric" placeholder="Repita a nova" value={conf} onChange={(e) => setConf(so(e.target.value))} className={campo} />
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={aoAbrir} onChange={(e) => setAoAbrir(e.target.checked)} /> Pedir toda vez que abrir o app
        </label>
        <label className="flex items-center gap-2">
          <span className="text-muted">e depois de</span>
          <select value={minutos} onChange={(e) => setMinutos(Number(e.target.value))} className="rounded-lg border border-line bg-bg px-2 py-1.5">
            {[1, 2, 5, 10, 15, 30, 60, 120, 240].map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} min` : `${m / 60} h`}
              </option>
            ))}
          </select>
          <span className="text-muted">parado</span>
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pendente} onClick={() => salvar(false)} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
          {pendente ? "Salvando…" : s.pin ? "Salvar" : "Ligar senha rápida"}
        </button>
        {s.pin && (
          <button type="button" disabled={pendente || !atual} onClick={() => salvar(true)} className="rounded-lg border border-line px-3 py-2 text-sm text-muted disabled:opacity-50">
            Desligar
          </button>
        )}
      </div>
    </section>
  );
}
