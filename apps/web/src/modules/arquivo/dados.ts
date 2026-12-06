import "server-only";
import { situacaoPanico } from "@/lib/panico-servidor";
import { rotaEscondida } from "@/lib/panico-cookie";
import { createClient } from "@/lib/supabase/server";
import type { EntidadeTabela, ItemArquivado } from "./tipos";

/** Ids arquivados de um tipo (para tirar das listas). */
export async function idsArquivados(entidade: EntidadeTabela): Promise<Set<string>> {
  const sb = await createClient();
  const { data } = await sb.from("arquivo").select("registro_id").eq("entidade", entidade);
  return new Set((data ?? []).map((r) => r.registro_id as string));
}

export async function estaArquivado(entidade: EntidadeTabela, id: string): Promise<boolean> {
  const sb = await createClient();
  const { data } = await sb.from("arquivo").select("registro_id").eq("entidade", entidade).eq("registro_id", id).maybeSingle();
  return Boolean(data);
}

/** Tudo que está no Arquivo, de todos os módulos. */
export async function listarArquivo(): Promise<ItemArquivado[]> {
  const sb = await createClient();
  const [tab, pessoas, carteiras, categorias, plantas, ambientes] = await Promise.all([
    sb.from("arquivo").select("entidade, registro_id, nome, em"),
    sb.from("pessoas").select("id, nome, apelido, tipo, updated_at").eq("arquivada", true).is("excluida_em", null),
    sb.from("fin_carteiras").select("id, nome, tipo").eq("arquivada", true),
    sb.from("fin_categorias").select("id, nome, tipo, emoji").eq("arquivada", true),
    sb.from("cult_plantas").select("id, nome, genetica, fase, updated_at").eq("arquivada", true),
    sb.from("cult_ambientes").select("id, nome, tipo, updated_at").eq("arquivado", true),
  ]);
  const href = { produto: (id: string) => `/produtos/${id}`, cupom: () => "/cupons", conta: (id: string) => `/contas/${id}` } as const;
  const detalhe = { produto: "sem estoque", cupom: "desativado", conta: "quitada ou cancelada" } as const;
  const itens: ItemArquivado[] = [];
  for (const r of tab.data ?? []) {
    const t = r.entidade as EntidadeTabela;
    itens.push({ tipo: t, id: r.registro_id as string, nome: r.nome as string, detalhe: detalhe[t], em: r.em as string, href: href[t](r.registro_id as string) });
  }
  for (const p of pessoas.data ?? [])
    itens.push({ tipo: "pessoa", id: p.id, nome: p.nome, detalhe: [p.apelido, p.tipo].filter(Boolean).join(" · ") || null, em: p.updated_at, href: `/pessoas/${p.id}` });
  for (const c of carteiras.data ?? []) itens.push({ tipo: "carteira", id: c.id, nome: c.nome, detalhe: c.tipo, em: null, href: "/financas" });
  for (const c of categorias.data ?? [])
    itens.push({ tipo: "categoria", id: c.id, nome: `${c.emoji ? `${c.emoji} ` : ""}${c.nome}`, detalhe: c.tipo === "entrada" ? "entrada" : "gasto", em: null, href: "/financas" });
  for (const p of plantas.data ?? [])
    itens.push({ tipo: "planta", id: p.id, nome: p.nome, detalhe: [p.genetica, p.fase].filter(Boolean).join(" · ") || null, em: p.updated_at, href: `/cultivo/plantas/${p.id}` });
  for (const a of ambientes.data ?? []) itens.push({ tipo: "ambiente", id: a.id, nome: a.nome, detalhe: a.tipo, em: a.updated_at, href: `/cultivo/ambientes/${a.id}` });
  // Modo pânico: nada que leve a um módulo escondido (nem contas de negócio).
  const pan = await situacaoPanico();
  if (!pan.ativo) return itens;
  const { data: neg } = await sb.from("contas").select("id").eq("panico", true);
  const negocio = new Set((neg ?? []).map((x) => x.id as string));
  return itens.filter((i) => !(i.href && rotaEscondida(i.href.split(/[?#]/)[0]!, pan.somem)) && !(i.tipo === "conta" && negocio.has(i.id)));
}
