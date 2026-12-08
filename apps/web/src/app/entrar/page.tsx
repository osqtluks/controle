import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { situacaoAcesso } from "@/modules/acesso/dados";
import { Entrar } from "@/modules/acesso/componentes/entrar";

export const metadata: Metadata = { title: { absolute: "Liberar aparelho" } };

async function Conteudo({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  await connection();
  const [s, sp] = await Promise.all([situacaoAcesso(), searchParams]);
  if (!s) redirect("/login");
  const volta = sp.volta && sp.volta.startsWith("/") && !sp.volta.startsWith("//") ? sp.volta : "/";
  return <Entrar inicial={s} volta={volta} />;
}

export default function EntrarPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <main data-sem-discreto className="flex flex-1 items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-card p-6">
        {/* eslint-disable-next-line @next/next/no-img-element -- ícone estático do próprio app */}
        <img src="/icon.svg" alt="" width={56} height={56} className="mb-5 size-14 rounded-2xl" />
        <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-hover" />}>
          <Conteudo searchParams={searchParams as Promise<{ volta?: string }>} />
        </Suspense>
      </div>
    </main>
  );
}
