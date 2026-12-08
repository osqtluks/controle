"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { lerSituacao, manter, sair, trancar } from "../acoes";
import type { Situacao } from "../tipos";
import { SenhaRapida } from "./entrar";

/**
 * Senha rápida POR CIMA da tela: tranca ao abrir o app (nova aba/abertura) e depois de um tempo parado,
 * sem sair da página — o que estava digitado continua ali. Ao acertar a senha, a tela some e os dados recarregam.
 * A trava de verdade é no banco (toda requisição); aqui é só a tela.
 */
export function Guarda({ inicial }: { inicial: Situacao }) {
  const router = useRouter();
  const [s, setS] = useState(inicial);
  const [trancado, setTrancado] = useState(false);
  const avisado = useRef(0); // última vez que avisou o banco que está em uso (ms)
  const trancadoRef = useRef(false);
  const limite = Math.max(1, inicial.pin_minutos) * 60_000;

  const travar = useCallback(async (avisarBanco: boolean) => {
    if (trancadoRef.current) return;
    trancadoRef.current = true;
    setTrancado(true);
    if (avisarBanco) await trancar().catch(() => {});
    const n = await lerSituacao().catch(() => null);
    if (!n) return;
    // O PC venceu o prazo do QR: aí não é só a senha, precisa liberar de novo pelo celular.
    if (!n.liberado) return window.location.replace(`/entrar?volta=${encodeURIComponent(location.pathname + location.search)}`);
    setS(n);
  }, []);

  useEffect(() => {
    if (!inicial.pin) return;
    // O banco tranca em (último aviso de uso + tempo dos Ajustes); a tela tranca 5 s antes, para nunca mostrar erro.
    const venceu = () => Date.now() - avisado.current >= limite - 5_000;
    const avisar = async () => {
      avisado.current = Date.now();
      if (!(await manter().catch(() => true))) void travar(false);
    };
    if (inicial.pin_ao_abrir && !sessionStorage.getItem("ct_aberto")) {
      sessionStorage.setItem("ct_aberto", "1");
      setTimeout(() => void travar(true), 0);
    } else void avisar();
    sessionStorage.setItem("ct_aberto", "1");

    const usar = () => {
      if (trancadoRef.current) return;
      if (venceu()) return void travar(true); // ficou parado: tranca antes de qualquer coisa
      if (Date.now() - avisado.current >= 20_000) void avisar();
    };
    // Parado: tranca sozinho na hora certa (não espera o próximo toque).
    const relogio = setInterval(() => {
      if (!trancadoRef.current && venceu()) void travar(true);
    }, 5_000);
    const voltou = () => {
      if (document.visibilityState === "visible") usar();
    };
    const eventos = ["pointerdown", "keydown", "scroll", "input"] as const;
    eventos.forEach((e) => window.addEventListener(e, usar, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", voltou);
    return () => {
      clearInterval(relogio);
      eventos.forEach((e) => window.removeEventListener(e, usar, { capture: true }));
      document.removeEventListener("visibilitychange", voltou);
    };
  }, [inicial.pin, inicial.pin_ao_abrir, limite, travar]);

  // PC liberado pelo QR com prazo: quando vence, volta para o QR (o rascunho do que estava digitando fica guardado).
  useEffect(() => {
    if (!inicial.expira_em) return;
    const falta = new Date(inicial.expira_em).getTime() - Date.now();
    if (falta > 2 ** 31 - 1) return;
    const t = setTimeout(async () => {
      const n = await lerSituacao().catch(() => null);
      if (n && !n.liberado) window.location.replace(`/entrar?volta=${encodeURIComponent(location.pathname + location.search)}`);
    }, Math.max(0, falta) + 1_000);
    return () => clearTimeout(t);
  }, [inicial.expira_em]);

  const abriu = useCallback(async () => {
    const n = await lerSituacao().catch(() => null);
    if (n && !n.autorizado) {
      if (!n.liberado) return window.location.replace(`/entrar?volta=${encodeURIComponent(location.pathname + location.search)}`);
      return setS(n);
    }
    trancadoRef.current = false;
    avisado.current = Date.now();
    setTrancado(false);
    router.refresh(); // recarrega só os dados (o que foi digitado fica)
  }, [router]);

  // Enquanto trancado, nada da página aparece nem rola por baixo.
  useEffect(() => {
    if (!trancado) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, [trancado]);

  if (!trancado) return null;
  return (
    <div data-sem-rascunho data-sem-discreto role="dialog" aria-modal="true" aria-label="Senha rápida" className="fixed inset-0 z-[100] flex items-center justify-center bg-bg px-4">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-card p-6">
        {/* eslint-disable-next-line @next/next/no-img-element -- ícone estático do próprio app */}
        <img src="/icon.svg" alt="" width={56} height={56} className="mx-auto size-14 rounded-2xl" />
        <p className="text-xs text-muted">Trancado. O que você estava fazendo continua do jeito que deixou.</p>
        <SenhaRapida key={s.pin_bloqueado_ate ?? "x"} s={s} aoAbrir={abriu} />
        <button type="button" onClick={() => void sair()} className="inline-flex items-center gap-1.5 text-xs text-faint hover:text-muted">
          <LogOut size={13} /> Sair desta conta
        </button>
      </div>
    </div>
  );
}
