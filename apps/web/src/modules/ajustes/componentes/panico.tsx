"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, Keyboard } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { lerAparencia, salvarAparencia } from "@/lib/aparencia";
import {
  aplicarPanico,
  atalhoDe,
  definirPanicoAtivo,
  EVENTO_PANICO,
  lerPanico,
  panicoAtivo,
  PANICO_PADRAO,
  rotaSome,
  salvarPanico,
  type ConfigPanico,
} from "@/lib/panico";
import { MODULOS, href } from "@/modules/registry";
import { DialogoSenha } from "@/modules/acesso/componentes/dialogo-senha";
import { Interruptor, LinhaAjuste, Pilulas } from "./controles";

/** Evento que o pontinho do nome (e quem mais quiser) dispara para ligar/desligar o pânico. */
export const ALTERNAR_PANICO = "ct-panico-alternar";
const CHAVE_DISCRETO_ANTES = "ct-panico-discreto-antes";

const assinar = (avisar: () => void) => {
  window.addEventListener(EVENTO_PANICO, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO_PANICO, avisar);
    window.removeEventListener("storage", avisar);
  };
};
let cacheCfg: { bruto: string | null; v: ConfigPanico } | null = null;
function useConfigPanico(): ConfigPanico {
  return useSyncExternalStore(
    assinar,
    () => {
      const bruto = localStorage.getItem("ct-panico");
      if (!cacheCfg || cacheCfg.bruto !== bruto) cacheCfg = { bruto, v: lerPanico() };
      return cacheCfg.v;
    },
    () => PANICO_PADRAO,
  );
}
function usePanicoAtivo(): boolean {
  return useSyncExternalStore(assinar, panicoAtivo, () => false);
}

function destinoDe(c: ConfigPanico) {
  const fica = MODULOS.filter((m) => m.pronto && !c.somem.includes(m.slug));
  const escolhido = fica.find((m) => m.slug === c.destino) ?? fica[0];
  return escolhido ? href(escolhido) : "/";
}

/**
 * Montado no layout da área logada: atalho do teclado, botão escondido do celular,
 * e tira da tela que sumiu.
 */
export function Panico() {
  const router = useRouter();
  const pathname = usePathname();
  const c = useConfigPanico();
  const ativo = usePanicoAtivo();
  const [pedindo, setPedindo] = useState(false);

  const entrar = useCallback(() => {
    const cfg = lerPanico();
    if (cfg.discreto) {
      const a = lerAparencia();
      localStorage.setItem(CHAVE_DISCRETO_ANTES, a.discreto ? "1" : "0");
      if (!a.discreto) salvarAparencia({ ...a, discreto: true });
    }
    definirPanicoAtivo(true);
    // Recarrega de verdade (não router.refresh): a tela atual pode ter sumido e o servidor responderia 404;
    // e o que o navegador guardou das telas escondidas não pode ficar para trás.
    const aqui = location.pathname;
    window.location.replace(rotaSome(aqui, cfg.somem) ? destinoDe(cfg) : aqui + location.search + location.hash);
  }, []);
  const sairDeVez = useCallback(() => {
    setPedindo(false);
    definirPanicoAtivo(false);
    const antes = localStorage.getItem(CHAVE_DISCRETO_ANTES);
    if (antes !== null) {
      localStorage.removeItem(CHAVE_DISCRETO_ANTES);
      const a = lerAparencia();
      if (a.discreto !== (antes === "1")) salvarAparencia({ ...a, discreto: antes === "1" });
    }
    window.location.reload(); // tudo volta do servidor, sem sobras do modo pânico
  }, []);
  const alternar = useCallback(() => {
    if (!panicoAtivo()) return entrar();
    if (lerPanico().senhaParaSair) setPedindo(true);
    else sairDeVez();
  }, [entrar, sairDeVez]);

  // Atalho do teclado e o evento do pontinho.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const at = lerPanico().atalho;
      if (!at || (e.target as HTMLElement)?.dataset?.gravandoAtalho !== undefined) return;
      if (atalhoDe(e) === at) {
        e.preventDefault();
        alternar();
      }
    };
    window.addEventListener("keydown", tecla);
    window.addEventListener(ALTERNAR_PANICO, alternar);
    return () => {
      window.removeEventListener("keydown", tecla);
      window.removeEventListener(ALTERNAR_PANICO, alternar);
    };
  }, [alternar]);

  // Na tela de um módulo que sumiu: vai para um que ficou.
  useEffect(() => {
    aplicarPanico();
    if (ativo && rotaSome(pathname, c.somem)) router.replace(destinoDe(c));
  }, [ativo, pathname, c, router]);

  // Celular: toque duas vezes no canto escolhido. Não põe nada por cima: só escuta os toques,
  // então o que estiver ali continua funcionando.
  useEffect(() => {
    let ultimo = 0;
    const toque = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || window.innerWidth >= 768) return;
      const canto = lerPanico().canto;
      const T = 56;
      const fundo = window.innerHeight - 64; // acima da barra de baixo
      const naX = canto.endsWith("esq") ? e.clientX <= T : e.clientX >= window.innerWidth - T;
      const naY = canto.startsWith("sup") ? e.clientY <= T : e.clientY >= fundo - T && e.clientY <= fundo;
      if (!naX || !naY) return void (ultimo = 0);
      const agora = Date.now();
      if (agora - ultimo < 450) {
        ultimo = 0;
        alternar();
      } else ultimo = agora;
    };
    window.addEventListener("pointerup", toque, { passive: true });
    return () => window.removeEventListener("pointerup", toque);
  }, [alternar]);

  return (
    <>
      {pedindo && <DialogoSenha motivo="Senha para sair do modo pânico" aoLiberar={sairDeVez} aoFechar={() => setPedindo(false)} />}
    </>
  );
}

/** Ajustes › Modo pânico. */
export function AjustesPanico() {
  const c = useConfigPanico();
  const ativo = usePanicoAtivo();
  const [gravando, setGravando] = useState(false);
  const mudar = (n: Partial<ConfigPanico>) => salvarPanico({ ...lerPanico(), ...n });
  const mods = MODULOS.filter((m) => m.pronto);
  const somem = mods.filter((m) => c.somem.includes(m.slug));
  const ficam = mods.filter((m) => !c.somem.includes(m.slug));
  const trocar = (slug: string) => {
    if (!c.somem.includes(slug) && ficam.length <= 1) return void toast.error("Pelo menos um menu tem que ficar.");
    mudar({ somem: c.somem.includes(slug) ? c.somem.filter((x) => x !== slug) : [...c.somem, slug] });
  };

  const coluna = (titulo: string, itens: typeof mods, cor: string) => (
    <div className="rounded-xl border border-line p-2">
      <div className={cn("mb-1 px-1 text-xs font-semibold uppercase tracking-wide", cor)}>
        {titulo} ({itens.length})
      </div>
      <div className="flex flex-col gap-1">
        {itens.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.slug}
              type="button"
              onClick={() => trocar(m.slug)}
              title="Clique para trocar de lado"
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-hover"
            >
              <Icon size={15} className="text-muted" />
              <span className="flex-1">{m.label}</span>
              <ArrowLeftRight size={12} className="text-faint" />
            </button>
          );
        })}
        {itens.length === 0 && <p className="px-2 py-3 text-xs text-faint">Nenhum.</p>}
      </div>
    </div>
  );

  return (
    <div className="divide-y divide-line">
      <div className="py-3">
        <div className="text-sm font-medium">O que some e o que fica</div>
        <div className="mb-3 text-xs text-muted">Toque num menu para trocar de lado. Vale só para este aparelho.</div>
        <div className="grid gap-3 sm:grid-cols-2">
          {coluna("Somem no pânico", somem, "text-red-400")}
          {coluna("Ficam", ficam, "text-emerald-400")}
        </div>
      </div>
      <LinhaAjuste titulo="Atalho no PC" descricao="Aperte o atalho em qualquer tela para sumir/voltar. O pontinho do nome AM420N.IA (no canto de cima) também liga e desliga.">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-gravando-atalho
            onClick={() => setGravando(true)}
            onBlur={() => setGravando(false)}
            onKeyDown={(e) => {
              if (!gravando) return;
              e.preventDefault();
              if (e.key === "Escape") return setGravando(false);
              if (e.key === "Backspace" || e.key === "Delete") {
                mudar({ atalho: "" });
                return setGravando(false);
              }
              const a = atalhoDe(e);
              if (!a) return;
              if (!a.includes("+")) return void toast.error("Use junto com Ctrl, Alt ou Shift.");
              mudar({ atalho: a });
              setGravando(false);
            }}
            className={cn(
              "inline-flex min-w-40 items-center justify-center gap-2 rounded-lg border px-3 py-2 font-mono text-sm",
              gravando ? "border-accent bg-accent/10 text-accent" : "border-line bg-card",
            )}
          >
            <Keyboard size={14} />
            {gravando ? "Aperte as teclas…" : c.atalho || "sem atalho"}
          </button>
        </div>
      </LinhaAjuste>
      <LinhaAjuste titulo="Botão escondido no celular" descricao="Invisível: toque duas vezes rápido bem no canto escolhido da tela (os de baixo ficam logo acima da barra de menus).">
        <Pilulas
          rotulo="Canto do botão"
          valor={c.canto}
          onMudar={(v) => mudar({ canto: v })}
          opcoes={[
            { v: "sup-esq", r: "↖ Em cima, esq." },
            { v: "sup-dir", r: "↗ Em cima, dir." },
            { v: "inf-esq", r: "↙ Embaixo, esq." },
            { v: "inf-dir", r: "↘ Embaixo, dir." },
          ]}
        />
      </LinhaAjuste>
      <LinhaAjuste titulo="Ir para" descricao="Se você estiver numa tela que some, vai para esta.">
        <select
          value={ficam.some((m) => m.slug === c.destino) ? c.destino : (ficam[0]?.slug ?? "")}
          onChange={(e) => mudar({ destino: e.target.value })}
          className="rounded-lg border border-line bg-bg px-3 py-2 text-sm"
        >
          {ficam.map((m) => (
            <option key={m.slug} value={m.slug}>
              {m.label}
            </option>
          ))}
        </select>
      </LinhaAjuste>
      <LinhaAjuste titulo="Ligar o modo discreto junto" descricao="Ao entrar no pânico, borra também os números (volta como estava ao sair).">
        <Interruptor rotulo="Modo discreto junto" ligado={c.discreto} onMudar={(v) => mudar({ discreto: v })} />
      </LinhaAjuste>
      <LinhaAjuste titulo="Pedir a senha rápida para sair" descricao="Para voltar os menus, pede a senha rápida (se você tiver uma).">
        <Interruptor rotulo="Senha para sair" ligado={c.senhaParaSair} onMudar={(v) => mudar({ senhaParaSair: v })} />
      </LinhaAjuste>
      <LinhaAjuste titulo={ativo ? "Pânico LIGADO neste aparelho" : "Testar"}>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(ALTERNAR_PANICO))}
          className={cn("rounded-lg border px-3 py-2 text-sm", ativo ? "border-red-500/50 bg-red-500/10 text-red-300" : "border-line bg-card text-muted hover:text-fg")}
        >
          {ativo ? "Desligar pânico" : "Ligar pânico agora"}
        </button>
      </LinhaAjuste>
    </div>
  );
}
