"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MODULOS, href } from "@/modules/registry";
import { cn } from "@/lib/cn";
import { LogOut, Search } from "lucide-react";
import { ABRIR_BUSCA } from "@/modules/busca/tipos";
import { sair } from "@/app/login/actions";

function ativo(pathname: string, h: string) {
  return h === "/" ? pathname === "/" : pathname.startsWith(h);
}

/** Barra lateral (desktop). */
export function Sidebar() {
  return <SidebarView pathname={usePathname()} />;
}

export function SidebarView({ pathname }: { pathname: string }) {
  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-line bg-panel px-3 py-5">
      <div className="px-3 pb-6 text-lg font-semibold tracking-tight">
        AM420N
        <button
          type="button"
          aria-label="."
          onClick={() => window.dispatchEvent(new Event("ct-panico-alternar"))}
          className="mx-px inline-block cursor-default text-accent outline-none"
        >
          .
        </button>
        IA
      </div>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(ABRIR_BUSCA))}
        className="mb-3 flex items-center gap-3 rounded-lg border border-line bg-card px-3 py-2 text-sm text-muted hover:border-accent/50 hover:text-fg"
      >
        <Search size={18} strokeWidth={1.75} />
        <span className="flex-1 text-left">Buscar</span>
        <kbd className="rounded border border-line px-1.5 text-xs">Ctrl K</kbd>
      </button>
      <nav className="flex flex-col gap-0.5">
        {MODULOS.map((m) => {
          const h = href(m);
          const Icon = m.icon;
          return (
            <Link
              key={m.slug}
              href={h}
              data-mod={m.slug || "painel"}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-hover hover:text-fg",
                ativo(pathname, h) && "bg-hover text-fg font-medium",
              )}
            >
              <Icon size={18} strokeWidth={1.75} />
              <span className="flex-1">{m.label}</span>
              {!m.pronto && <span className="text-xs uppercase tracking-wide text-faint">breve</span>}
            </Link>
          );
        })}
      </nav>
      <form action={sair} className="mt-auto">
        <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-hover hover:text-fg">
          <LogOut size={18} strokeWidth={1.75} />
          Sair
        </button>
      </form>
    </aside>
  );
}

/** Barra inferior (celular): os 5 mais usados. */
const NO_CELULAR = ["", "vendas", "contas", "produtos", "menu"];

export function BottomNav() {
  return <BottomNavView pathname={usePathname()} />;
}

export function BottomNavView({ pathname }: { pathname: string }) {
  const itens = NO_CELULAR.map((s) => MODULOS.find((m) => m.slug === s)!);
  return (
    <nav className="md:hidden fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      {itens.map((m) => {
        const h = href(m);
        const Icon = m.icon;
        return (
          <Link
            key={m.slug}
            href={h}
            data-mod={m.slug || "painel"}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 py-2.5 text-xs text-muted",
              ativo(pathname, h) && "text-accent",
            )}
          >
            <Icon size={20} strokeWidth={1.75} />
            {m.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(ABRIR_BUSCA))}
        className="flex flex-1 flex-col items-center gap-1 py-2.5 text-xs text-muted"
      >
        <Search size={20} strokeWidth={1.75} />
        Buscar
      </button>
    </nav>
  );
}
