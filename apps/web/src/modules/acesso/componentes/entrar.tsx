"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import QRCode from "qrcode";
import { KeyRound, LifeBuoy, LogOut, Smartphone } from "lucide-react";
import { conferirPin, lerSituacao, pedirAcesso, recuperar, sair } from "../acoes";
import type { Situacao } from "../tipos";

const campo = "w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm outline-none focus:border-accent";
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Tela entre o login e o sistema: senha rápida e/ou QR para o celular liberar este aparelho. */
export function Entrar({ inicial, volta }: { inicial: Situacao; volta: string }) {
  const [s, setS] = useState(inicial);

  const atualizar = useCallback(async () => {
    let n: Situacao | null;
    try {
      n = await lerSituacao();
    } catch {
      return window.location.reload(); // na dúvida, recarrega: o servidor leva à tela certa
    }
    if (!n) return window.location.replace("/login");
    if (n.autorizado) {
      // Já conta como "aberto" nesta aba: a tela de destino não pede a senha rápida de novo.
      sessionStorage.setItem("ct_aberto", "1");
      return window.location.replace(volta);
    }
    setS((a) => (a.desbloqueado === n.desbloqueado && a.liberado === n.liberado ? a : n));
  }, [volta]);

  return (
    <div className="space-y-4">
      {!s.desbloqueado ? <SenhaRapida s={s} aoAbrir={atualizar} /> : !s.liberado ? <PedirQr aoLiberar={atualizar} /> : null}
      <button type="button" onClick={() => void sair()} className="inline-flex items-center gap-1.5 text-xs text-faint hover:text-muted">
        <LogOut size={13} /> Sair desta conta
      </button>
    </div>
  );
}

export function SenhaRapida({ s, aoAbrir }: { s: Situacao; aoAbrir: () => Promise<void> }) {
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState<string | null>(s.pin_bloqueado_ate && new Date(s.pin_bloqueado_ate) > new Date() ? `Muitas tentativas. Tente depois das ${hora(s.pin_bloqueado_ate)}.` : null);
  const [pendente, iniciar] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    iniciar(async () => {
      const r = await conferirPin(pin);
      setPin("");
      if (r.ok) return void (await aoAbrir());
      if (r.desconectado) return window.location.replace("/login");
      if (r.erro) return setMsg(r.erro);
      if (r.bloqueado_ate) return setMsg(`Muitas tentativas. Tente depois das ${hora(r.bloqueado_ate)}.`);
      setMsg(`Senha errada. ${r.restam ?? ""} tentativa(s) antes de esperar 5 minutos.`);
    });
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <KeyRound size={16} className="text-accent" /> Senha rápida
      </div>
      <input
        autoFocus
        type="password"
        inputMode="numeric"
        autoComplete="off"
        pattern="[0-9]*"
        maxLength={12}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        className={`${campo} text-center text-2xl tracking-[0.5em]`}
        aria-label="Senha rápida"
      />
      {msg && <p className="text-sm text-red-400">{msg}</p>}
      <button disabled={pendente || pin.length < 4} className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-black disabled:opacity-50">
        {pendente ? "Conferindo…" : "Abrir"}
      </button>
      <p className="text-[11px] text-faint">Esqueceu? Use “Sair”, entre de novo e use um código de recuperação.</p>
    </form>
  );
}

function PedirQr({ aoLiberar }: { aoLiberar: () => Promise<void> }) {
  const [img, setImg] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [recup, setRecup] = useState(false);
  const vivo = useRef(true);

  useEffect(() => {
    vivo.current = true;
    async function gerar() {
      const r = await pedirAcesso();
      if (!vivo.current) return;
      if ("erro" in r) return setErro(r.erro);
      setErro(null);
      setImg(await QRCode.toDataURL(r.url, { width: 280, margin: 1, errorCorrectionLevel: "M" }));
    }
    void gerar();
    const novo = setInterval(gerar, 100_000); // o código vale 2 minutos
    const olha = setInterval(() => void aoLiberar(), 2500);
    return () => {
      vivo.current = false;
      clearInterval(novo);
      clearInterval(olha);
    };
  }, [aoLiberar]);

  if (recup) return <Recuperar voltar={() => setRecup(false)} aoRecuperar={aoLiberar} />;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Smartphone size={16} className="text-accent" /> Libere este aparelho pelo celular
      </div>
      <div className="mx-auto grid size-[280px] place-items-center overflow-hidden rounded-xl bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- QR gerado aqui mesmo */}
        {img ? <img src={img} alt="QR para liberar este aparelho" className="size-full" /> : <span className="text-xs text-black/50">gerando…</span>}
      </div>
      {erro && <p className="text-sm text-red-400">{erro}</p>}
      <ol className="list-decimal space-y-1 pl-5 text-xs text-muted">
        <li>Abra o Controle no seu celular.</li>
        <li>
          Vá em <b>Segurança</b> → <b>Ler QR</b> (ou aponte a câmera do celular).
        </li>
        <li>Confirme. Esta tela entra sozinha.</li>
      </ol>
      <button type="button" onClick={() => setRecup(true)} className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg">
        <LifeBuoy size={13} /> Perdi o celular (usar código de recuperação)
      </button>
    </div>
  );
}

function Recuperar({ voltar, aoRecuperar }: { voltar: () => void; aoRecuperar: () => Promise<void> }) {
  const [c, setC] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await recuperar(c);
          if ("erro" in r) return setMsg(r.erro);
          await aoRecuperar();
        });
      }}
      className="space-y-3"
    >
      <div className="text-sm font-medium">Código de recuperação</div>
      <p className="text-xs text-muted">
        Um dos 8 códigos que apareceram quando você ativou a proteção. Ele <b>desconecta todos os aparelhos</b> (inclusive o celular perdido), faz deste o
        celular principal e apaga a senha rápida.
      </p>
      <input value={c} onChange={(e) => setC(e.target.value)} autoComplete="off" className={`${campo} font-mono uppercase`} placeholder="XXXXXXXXXX" />
      {msg && <p className="text-sm text-red-400">{msg}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={voltar} className="rounded-lg px-3 py-2 text-sm text-muted">
          Voltar
        </button>
        <button disabled={pendente} className="flex-1 rounded-lg bg-accent py-2 text-sm font-semibold text-black disabled:opacity-50">
          {pendente ? "Conferindo…" : "Recuperar"}
        </button>
      </div>
    </form>
  );
}
