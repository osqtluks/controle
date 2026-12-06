import { Suspense } from "react";
import { Toaster } from "sonner";
import { BottomNav, BottomNavView, Sidebar, SidebarView } from "@/components/shell/nav";
import { SoltarImagem } from "@/components/soltar-imagem";
import { AtalhoDiscreto, OlhoDiscreto } from "@/modules/ajustes/componentes/aparencia";
import { Panico } from "@/modules/ajustes/componentes/panico";
import { BarraSessao } from "@/modules/sessoes/componentes/barra-sessao";
import { GuardaAcesso } from "@/modules/acesso/componentes/guarda-servidor";
import { BuscaGlobal } from "@/modules/busca/componentes/busca-global";
import { RascunhosFormularios } from "@/modules/rascunhos/componentes/rascunhos-formularios";

// Área logada. Quem não tem sessão é barrado antes, no `src/proxy.ts`,
// e os dados em si são protegidos por RLS no banco.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {/* O menu lê a URL (item ativo); o fallback é o mesmo menu sem destaque. */}
      <Suspense fallback={<SidebarView pathname="" />}>
        <Sidebar />
      </Suspense>
      <main className="flex-1 min-w-0 px-4 pt-6 pb-24 md:px-8 md:pb-10">
        {/* Sessão atual (real ou de teste) e o seletor para trocar. */}
        <Suspense fallback={null}>
          <BarraSessao />
        </Suspense>
        {children}
      </main>
      <Suspense fallback={<BottomNavView pathname="" />}>
        <BottomNav />
      </Suspense>
      {/* Avisos (ex.: "foi para a Lixeira · Desfazer"); no celular, acima da barra inferior. */}
      <AtalhoDiscreto />
      {/* Busca em tudo (Ctrl+K, "/" ou o botão Buscar). */}
      <BuscaGlobal />
      {/* Celular: olhinho que mostra/esconde os números (mostrar pede a senha rápida). */}
      <OlhoDiscreto />
      {/* Modo pânico: atalho, pontinho do nome e botão escondido. */}
      <Suspense fallback={null}>
        <Panico />
      </Suspense>
      {/* Arrastar/colar imagem em qualquer página com campo de foto. */}
      <SoltarImagem />
      {/* Senha rápida: tranca ao abrir e depois de um tempo parado. */}
      <Suspense fallback={null}>
        <GuardaAcesso />
      </Suspense>
      {/* Tudo que é digitado fica guardado (volta ao abrir a tela de novo). */}
      <Suspense fallback={null}>
        <RascunhosFormularios />
      </Suspense>
      <Toaster theme="dark" position="bottom-center" richColors closeButton mobileOffset={{ bottom: 80 }} />
    </>
  );
}
