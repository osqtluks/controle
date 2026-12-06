"use client";

import { useEffect } from "react";
import { manter, trancar } from "../acoes";

/**
 * Senha rápida: tranca ao abrir o app (nova aba/abertura) e mantém desbloqueado enquanto você usa.
 * Parado mais que o tempo dos Ajustes → o banco tranca sozinho e, no próximo toque, volta para a senha.
 */
export function Guarda({ pin, aoAbrir }: { pin: boolean; aoAbrir: boolean }) {
  useEffect(() => {
    if (!pin) return;
    const pedir = () => window.location.replace(`/entrar?volta=${encodeURIComponent(location.pathname + location.search)}`);
    if (aoAbrir && !sessionStorage.getItem("ct_aberto")) {
      sessionStorage.setItem("ct_aberto", "1");
      void trancar().then(pedir);
      return;
    }
    sessionStorage.setItem("ct_aberto", "1");
    let ultimo = Date.now();
    const tocar = async () => {
      if (Date.now() - ultimo < 30_000) return;
      ultimo = Date.now();
      if (!(await manter())) pedir();
    };
    const eventos = ["pointerdown", "keydown", "scroll"] as const;
    eventos.forEach((e) => window.addEventListener(e, tocar, { passive: true }));
    const voltou = () => {
      if (document.visibilityState !== "visible") return;
      ultimo = 0;
      void tocar();
    };
    document.addEventListener("visibilitychange", voltou);
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, tocar));
      document.removeEventListener("visibilitychange", voltou);
    };
  }, [pin, aoAbrir]);
  return null;
}
