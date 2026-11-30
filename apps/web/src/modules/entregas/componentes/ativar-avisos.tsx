"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellRing } from "lucide-react";
import { toast } from "sonner";
import { inscreverPush, removerPush } from "../acoes";

/** Chave pública VAPID (pode ficar no código; a privada fica só no banco). */
const VAPID_PUBLICA = "BOkhjh7WgFXL7xtUHL5q0qEQLaOlcdsYWmC12Tzl-ZW-_OWJoQYPYOmrGpbUaQ8CooCKc6WeP0ICi6goGLJE3gk";

function chaveBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const bruto = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(bruto.length));
  for (let i = 0; i < bruto.length; i++) out[i] = bruto.charCodeAt(i);
  return out;
}

type Estado = "carregando" | "sem_suporte" | "ios_instalar" | "bloqueado" | "desligado" | "ligado";

/** Liga/desliga os avisos push neste aparelho (entregas e retiradas pendentes de 10 em 10 min). */
export function AtivarAvisos() {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [pendente, iniciar] = useTransition();

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const instalado = window.matchMedia("(display-mode: standalone)").matches;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        return setEstado(ios && !instalado ? "ios_instalar" : "sem_suporte");
      }
      if (Notification.permission === "denied") return setEstado("bloqueado");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setEstado(sub ? "ligado" : "desligado");
    })().catch(() => setEstado("sem_suporte"));
  }, []);

  function ligar() {
    iniciar(async () => {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") return setEstado(perm === "denied" ? "bloqueado" : "desligado");
        const reg = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(VAPID_PUBLICA) });
        const j = sub.toJSON();
        const r = await inscreverPush({
          endpoint: sub.endpoint,
          p256dh: j.keys?.p256dh ?? "",
          auth: j.keys?.auth ?? "",
          aparelho: navigator.userAgent,
        });
        if ("erro" in r) throw new Error(r.erro);
        setEstado("ligado");
        toast.success("Avisos ligados neste aparelho.");
      } catch (e) {
        toast.error(`Não consegui ligar os avisos: ${(e as Error).message}`);
      }
    });
  }

  function desligar() {
    iniciar(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removerPush(sub.endpoint);
        await sub.unsubscribe();
      }
      setEstado("desligado");
      toast("Avisos desligados neste aparelho.");
    });
  }

  if (estado === "carregando") return null;
  if (estado === "ligado")
    return (
      <button type="button" onClick={desligar} disabled={pendente} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 px-3 py-1.5 text-xs text-emerald-300">
        <BellRing size={14} /> Avisos ligados neste aparelho
      </button>
    );
  if (estado === "desligado")
    return (
      <button type="button" onClick={ligar} disabled={pendente} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black">
        <Bell size={14} /> Ligar avisos neste aparelho
      </button>
    );
  return (
    <p className="text-[11px] text-muted">
      {estado === "ios_instalar"
        ? "No iPhone, os avisos só funcionam com o app instalado: Compartilhar › Adicionar à Tela de Início, e abra por lá."
        : estado === "bloqueado"
          ? "Os avisos estão bloqueados neste navegador. Libere nas configurações do site."
          : "Este navegador não recebe avisos push."}
    </p>
  );
}
