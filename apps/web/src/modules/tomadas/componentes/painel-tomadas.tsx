"use client";

import { useEffect, useState, useTransition } from "react";
import { AlarmClock, Link2, Loader2, Moon, Plug, Sun, Power, RefreshCw, Search, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { aparelhosDaConta, alternar, interruptoresDoAparelho, resumoAgendamentos, atualizarEstados, desconectar, excluirTomada, salvarConexao, salvarTomada } from "../acoes";
import type { ConexaoTuya, Tomada } from "../tipos";
import { Programacao } from "./programacao";

const REGIOES = [
  { id: "us", nome: "América Ocidental (Brasil)" },
  { id: "ueaz", nome: "América Oriental" },
  { id: "eu", nome: "Europa Central" },
  { id: "weaz", nome: "Europa Ocidental" },
  { id: "cn", nome: "China" },
  { id: "in", nome: "Índia" },
];

const campo = "w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm";

type Horarios = { liga: string[]; desliga: string[] };

/** "18/6", "12/12"… quando há exatamente um liga e um desliga por dia. */
function ciclo(h: Horarios): string | null {
  if (h.liga.length !== 1 || h.desliga.length !== 1) return null;
  const min = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
  const ligada = (min(h.desliga[0]!) - min(h.liga[0]!) + 1440) % 1440;
  if (ligada % 60) return null;
  const fixo: Record<string, string> = { "00:30": "noturno", "12:30": "diurno" };
  const tipo = fixo[h.liga[0]!] && (ligada === 720 || ligada === 1080) ? ` ${fixo[h.liga[0]!]}` : "";
  return `${ligada / 60}×${24 - ligada / 60}${tipo}`;
}

function CartaoTomada({ t, conectado, ambiente, horarios, onMudou }: { t: Tomada; conectado: boolean; ambiente: string | null; horarios?: Horarios; onMudou: () => void }) {
  const [ligada, setLigada] = useState(t.ligada);
  const [pendente, iniciar] = useTransition();
  const [programando, setProgramando] = useState(false);

  function apertar() {
    if (!conectado) return void toast.info("Conecte a conta Tuya (lá embaixo) para ligar e desligar de verdade.");
    const alvo = !ligada;
    const antes = ligada;
    setLigada(alvo);
    iniciar(async () => {
      const r = await alternar(t.id, alvo);
      if ("erro" in r) {
        setLigada(antes);
        toast.error(r.erro);
      } else setLigada(r.ligada);
    });
  }

  function remover() {
    iniciar(async () => {
      const r = await excluirTomada(t.id);
      if ("erro" in r) return void toast.error(r.erro);
      toast(`"${t.nome}" saiu do app (o aparelho não muda).`, {
        duration: 10_000,
        action: { label: "Desfazer", onClick: () => void salvarTomada(r.antes).then((x) => "erro" in x && toast.error(x.erro)) },
      });
    });
  }

  return (
    <li className={cn("relative flex flex-col items-center gap-3 rounded-2xl border p-4 text-center transition-colors", ligada ? "border-emerald-400/40 bg-emerald-500/5" : "border-line bg-card")}>
      {conectado && (
        <button
          type="button"
          onClick={() => setProgramando(true)}
          className="absolute left-2 top-2 rounded p-1 text-muted hover:text-accent"
          aria-label={`Timer e agendamentos de ${t.nome}`}
          title="Timer e agendamentos"
        >
          <AlarmClock size={16} />
        </button>
      )}
      {programando && <Programacao id={t.id} nome={t.nome} onFechar={() => setProgramando(false)} onMudou={onMudou} />}
      <button type="button" onClick={remover} disabled={pendente} className="absolute right-2 top-2 rounded p-1 text-faint hover:text-red-300" aria-label={`Remover ${t.nome} do app`} title="Remover do app">
        <Trash2 size={14} />
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={!!ligada}
        aria-label={`${t.nome}: ${ligada ? "ligada" : "desligada"}`}
        onClick={apertar}
        disabled={pendente}
        className={cn(
          "grid size-20 place-items-center rounded-full border-2 transition-all",
          ligada ? "border-emerald-300 bg-emerald-400 text-black shadow-[0_0_30px_rgba(52,211,153,0.55)]" : "border-line bg-bg text-muted hover:text-fg",
          !conectado && "opacity-60",
        )}
      >
        {pendente ? <Loader2 className="animate-spin" size={28} /> : <Power size={30} strokeWidth={2.5} />}
      </button>
      <div className="min-w-0">
        <div className="truncate font-semibold">{t.nome}</div>
        <div className="text-xs text-muted">
          {ligada === null ? "estado desconhecido" : ligada ? "ligada" : "desligada"}
          {ambiente ? ` · ${ambiente}` : ""}
        </div>
        {horarios && (horarios.liga.length > 0 || horarios.desliga.length > 0) && (
          <button type="button" onClick={() => setProgramando(true)} className="mt-2 w-full space-y-1 rounded-xl border border-line bg-bg/60 px-2 py-2 text-left hover:border-accent/50">
            {ciclo(horarios) && <div className="text-center text-xs font-semibold uppercase tracking-wide text-accent">ciclo {ciclo(horarios)}</div>}
            {(horarios.liga.length > 1 || horarios.desliga.length > 1) && (
              <div className="text-center text-xs font-semibold text-amber-300">⚠ horário a mais: confira</div>
            )}
            {horarios.liga.length > 0 && (
              <div className="flex items-center justify-center gap-1.5 text-lg font-bold tabular-nums text-emerald-300">
                <Sun size={17} /> {horarios.liga.join(" · ")}
              </div>
            )}
            {horarios.desliga.length > 0 && (
              <div className="flex items-center justify-center gap-1.5 text-lg font-bold tabular-nums text-orange-300">
                <Moon size={17} /> {horarios.desliga.join(" · ")}
              </div>
            )}
          </button>
        )}
        {t.potencia_w !== null && (
          <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-400/10 px-2 py-0.5 text-xs tabular-nums text-amber-300">
            <Zap size={11} /> {Number(t.potencia_w).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} W
          </div>
        )}
      </div>
    </li>
  );
}

function NovaTomada({ ambientes, conectado }: { ambientes: { id: string; nome: string }[]; conectado: boolean }) {
  const [nome, setNome] = useState("");
  const [device, setDevice] = useState("");
  const [codigo, setCodigo] = useState("switch_1");
  const [ambiente, setAmbiente] = useState("");
  const [achados, setAchados] = useState<{ id: string; nome: string; online: boolean }[] | null>(null);
  /** Interruptores do aparelho escolhido: régua tem vários (switch_1, switch_2…), cada um é uma tomada. */
  const [saidas, setSaidas] = useState<{ codigo: string; ligado: boolean }[] | null>(null);
  const [pendente, iniciar] = useTransition();

  const buscar = () =>
    iniciar(async () => {
      const r = await aparelhosDaConta();
      if ("erro" in r) return void toast.error(r.erro);
      setAchados(r.aparelhos);
      if (!r.aparelhos.length) toast.info("Nenhum aparelho no projeto. Vincule o app Smart Life ao projeto (Link App Account).");
    });

  const verSaidas = (id: string) =>
    iniciar(async () => {
      setSaidas(null);
      const r = await interruptoresDoAparelho(id);
      if ("erro" in r) return void toast.error(r.erro);
      setSaidas(r.interruptores);
      if (r.interruptores[0]) setCodigo(r.interruptores[0].codigo);
    });

  /** Régua: cadastra uma tomada por interruptor ("Régua 1", "Régua 2"…). */
  const salvarTodas = () =>
    iniciar(async () => {
      if (!saidas) return;
      const base = nome.trim() || "Tomada";
      let ok = 0;
      for (const [i, x] of saidas.entries()) {
        const r = await salvarTomada({ nome: `${base} ${i + 1}`, device_id: device, codigo: x.codigo, ambiente_id: ambiente || null });
        if ("erro" in r) toast.error(`${x.codigo}: ${r.erro}`);
        else ok++;
      }
      if (ok) toast.success(`${ok} tomada(s) cadastrada(s). Teste cada uma para ver qual liga as luzes e renomeie.`);
      setNome("");
      setDevice("");
      setSaidas(null);
    });

  const salvar = () =>
    iniciar(async () => {
      const r = await salvarTomada({ nome, device_id: device, codigo, ambiente_id: ambiente || null });
      if ("erro" in r) return void toast.error(r.erro);
      toast.success("Tomada cadastrada.");
      setNome("");
      setDevice("");
      setSaidas(null);
    });

  return (
    <div className="space-y-3">
      {conectado && (
        <div className="space-y-2">
          <button type="button" onClick={buscar} disabled={pendente} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-muted hover:text-fg">
            <Search size={15} /> Buscar aparelhos da minha conta
          </button>
          {achados && achados.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {achados.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setDevice(a.id);
                      if (!nome) setNome(a.nome);
                      verSaidas(a.id);
                    }}
                    className={cn("rounded-lg border px-3 py-1.5 text-xs", device === a.id ? "border-accent text-accent" : "border-line text-muted hover:text-fg")}
                  >
                    {a.nome} {a.online ? "🟢" : "⚪"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={campo} placeholder="Nome (ex.: Luz da estufa)" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} />
        <input
          className={cn(campo, "font-mono")}
          placeholder="ID do aparelho (Device ID)"
          value={device}
          onChange={(e) => {
            setDevice(e.target.value);
            setSaidas(null);
          }}
          onBlur={() => conectado && /^[A-Za-z0-9]{6,40}$/.test(device.trim()) && !saidas && verSaidas(device.trim())}
        />
        <input className={cn(campo, "font-mono")} placeholder="switch_1" value={codigo} onChange={(e) => setCodigo(e.target.value)} title="Tomada simples: switch_1. Régua: switch_1, switch_2…" />
        <select className={campo} value={ambiente} onChange={(e) => setAmbiente(e.target.value)} aria-label="Ambiente do cultivo (opcional)">
          <option value="">Sem ambiente</option>
          {ambientes.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nome}
            </option>
          ))}
        </select>
      </div>
      {saidas && saidas.length > 1 && (
        <div className="space-y-2 rounded-lg border border-accent/30 bg-accent/5 p-3 text-sm">
          <p>
            Esse aparelho é uma <b>régua com {saidas.length} saídas</b>. Cada saída liga e desliga separado: escolha qual é esta, ou cadastre todas.
          </p>
          <div className="flex flex-wrap gap-2">
            {saidas.map((x, i) => (
              <button
                key={x.codigo}
                type="button"
                onClick={() => setCodigo(x.codigo)}
                className={cn("rounded-lg border px-3 py-1.5 text-xs", codigo === x.codigo ? "border-accent text-accent" : "border-line text-muted hover:text-fg")}
              >
                Saída {i + 1} · {x.ligado ? "ligada" : "desligada"}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={salvar} disabled={pendente || !nome.trim() || !device.trim()} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-40">
          Adicionar tomada
        </button>
        {saidas && saidas.length > 1 && (
          <button type="button" onClick={salvarTodas} disabled={pendente || !device.trim()} className="rounded-lg border border-accent/50 px-4 py-2 text-sm font-semibold text-accent disabled:opacity-40">
            Adicionar as {saidas.length} saídas
          </button>
        )}
      </div>
    </div>
  );
}

function Conexao({ c }: { c: ConexaoTuya | null }) {
  const [regiao, setRegiao] = useState(c?.regiao ?? "us");
  const [id, setId] = useState(c?.access_id ?? "");
  const [secret, setSecret] = useState("");
  const [pendente, iniciar] = useTransition();

  const salvar = () =>
    iniciar(async () => {
      const r = await salvarConexao({ regiao, access_id: id, access_secret: secret });
      if ("erro" in r) return void toast.error(r.erro);
      setSecret("");
      toast.success("Conta Tuya conectada e testada.");
    });

  return (
    <div className="space-y-3 text-sm">
      {c ? (
        <p className="flex flex-wrap items-center gap-2 text-emerald-300">
          <Link2 size={15} /> Conectado · {REGIOES.find((r) => r.id === c.regiao)?.nome} · chave …{c.secret_final}
          <button
            type="button"
            onClick={() => iniciar(async () => void (await desconectar()))}
            className="ml-auto text-xs text-muted underline hover:text-red-300"
          >
            Desconectar
          </button>
        </p>
      ) : (
        <ol className="list-decimal space-y-1 pl-5 text-xs text-muted">
          <li>
            Crie uma conta grátis em <strong className="text-fg">platform.tuya.com</strong> e um projeto em Cloud › Development (tipo “Smart Home”, data center{" "}
            <strong className="text-fg">Western America</strong>).
          </li>
          <li>
            No projeto, em Devices › <strong className="text-fg">Link App Account</strong>, escaneie o QR com o app <strong className="text-fg">Smart Life</strong> (o mesmo da tomada Coibeu).
          </li>
          <li>
            Em Overview, copie o <strong className="text-fg">Access ID</strong> e o <strong className="text-fg">Access Secret</strong> e cole aqui. A chave fica guardada só na sua conta e nunca volta para a tela.
          </li>
        </ol>
      )}
      <div className="grid gap-2 sm:grid-cols-3">
        <select className={campo} value={regiao} onChange={(e) => setRegiao(e.target.value)} aria-label="Região (data center)">
          {REGIOES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nome}
            </option>
          ))}
        </select>
        <input className={cn(campo, "font-mono")} placeholder="Access ID" value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" />
        <input
          className={cn(campo, "font-mono")}
          type="password"
          placeholder={c ? "Access Secret (vazio = manter)" : "Access Secret"}
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          autoComplete="new-password"
        />
      </div>
      <button type="button" onClick={salvar} disabled={pendente || !id.trim() || (!c && !secret.trim())} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 font-semibold text-black disabled:opacity-40">
        {pendente && <Loader2 size={15} className="animate-spin" />} {c ? "Salvar e testar" : "Conectar e testar"}
      </button>
    </div>
  );
}

export function PainelTomadas({ tomadas, conexao, ambientes }: { tomadas: Tomada[]; conexao: ConexaoTuya | null; ambientes: { id: string; nome: string }[] }) {
  const [pendente, iniciar] = useTransition();
  const nomeAmb = new Map(ambientes.map((a) => [a.id, a.nome]));
  const conectado = !!conexao;
  const temTomadas = tomadas.length > 0;
  const [horarios, setHorarios] = useState<Record<string, Horarios>>({});
  const lerHorarios = () =>
    void resumoAgendamentos().then((r) => {
      if (!("erro" in r)) setHorarios(r.porTomada);
    });

  // Ao abrir a tela, confere na nuvem o estado de verdade (alguém pode ter mexido pelo app da Tuya ou por agendamento).
  useEffect(() => {
    if (!conectado || !temTomadas) return;
    void atualizarEstados();
    lerHorarios();
  }, [conectado, temTomadas]);

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-muted">Suas tomadas ({tomadas.length})</h2>
          {conectado && tomadas.length > 0 && (
            <button
              type="button"
              onClick={() => iniciar(async () => void (await atualizarEstados().then((r) => ("erro" in r ? toast.error(r.erro) : r.falhas && toast.warning(`${r.falhas} sem resposta.`)))))}
              disabled={pendente}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-fg"
            >
              <RefreshCw size={13} className={pendente ? "animate-spin" : ""} /> Atualizar estados
            </button>
          )}
        </div>
        {tomadas.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
            <Plug size={28} className="text-faint" />
            Nenhuma tomada ainda. Cadastre abaixo (dá para cadastrar antes de conectar a conta).
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {tomadas.map((t) => (
              <CartaoTomada key={`${t.id}-${t.ligada}-${t.lida_em}`} t={t} conectado={conectado} ambiente={t.ambiente_id ? (nomeAmb.get(t.ambiente_id) ?? null) : null} horarios={horarios[t.id]} onMudou={lerHorarios} />
            ))}
          </ul>
        )}
        {!conectado && tomadas.length > 0 && (
          <p className="text-xs text-amber-300">Ainda sem conta Tuya conectada: os botões ficam esperando a conexão (lá embaixo).</p>
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-line bg-card p-4">
        <h2 className="font-medium">Nova tomada</h2>
        <NovaTomada ambientes={ambientes} conectado={conectado} />
      </section>

      <section className="space-y-3 rounded-xl border border-line bg-card p-4">
        <h2 className="font-medium">Conta Tuya / Smart Life</h2>
        <Conexao c={conexao} />
      </section>
    </div>
  );
}
