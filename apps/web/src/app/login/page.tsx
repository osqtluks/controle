import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { FormLogin } from "./form";

// Título neutro de propósito: uma tela de senha com nome de marca é marcada como golpe pelo navegador.
export const metadata: Metadata = { title: { absolute: "Entrar" } };

/** Tela de entrar disfarçada de portal de joguinhos (nome e logo nossos, nada copiado de marca). */
export default function Login() {
  return (
    <main data-sem-discreto className="relative flex min-h-dvh flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-4 py-8">
      {/* Fundo: mosaico de joguinhos, escurecido para o formulário ler bem. */}
      {/* Mosaico inclinado para trás, desfocado, indo e voltando na diagonal devagar. */}
      <div aria-hidden className="fundo-login-cena absolute inset-0 -z-10 overflow-hidden">
        <div className="fundo-login-mosaico" />
      </div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-black/55" />

      <div className="flex items-center gap-2.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" className="size-11" />
        <span className="text-3xl font-black uppercase tracking-tight text-white">
          Play<span className="text-emerald-300">zone</span>
        </span>
      </div>

      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[#1b1d22]/95 shadow-2xl backdrop-blur">
        <div className="p-6">
          <h1 className="mb-5 text-xl font-semibold">Entrar</h1>
          <FormLogin />
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-gradient-to-b from-slate-300/25 to-slate-400/10 px-6 py-5 backdrop-blur-md">
          <p className="text-2xl font-black uppercase leading-[1.05] tracking-tight text-white drop-shadow">
            Controle
            <br />
            parental
            <br />
            ativado
          </p>
          <div className="grid size-20 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-slate-100 to-slate-300 text-slate-500 shadow-lg">
            <Lock size={44} strokeWidth={2.2} />
          </div>
        </div>
      </div>

      <div className="w-full max-w-[17rem] rounded-sm bg-black p-2 text-white shadow-xl">
        <div className="mb-1.5 text-center text-xs font-bold uppercase">Classificação indicativa: 16 anos</div>
        <div className="flex items-center gap-3 rounded-md bg-white p-1.5">
          <span className="grid size-12 place-items-center rounded bg-red-600 text-2xl font-black text-white">16</span>
          <span className="text-xs text-neutral-700">Violência</span>
        </div>
        <div className="mt-1.5 text-center text-xs leading-tight">
          Interação entre usuários
          <br />
          Compras no jogo
        </div>
      </div>
    </main>
  );
}
