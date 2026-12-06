import "server-only";
import { emPanico } from "@/lib/panico-servidor";
import { createClient } from "@/lib/supabase/server";
import type { Carteira, Categoria } from "./tipos";

export interface ContaAberta {
  id: string;
  tipo: "receber" | "pagar";
  pessoa_id: string | null;
  descricao: string;
  restante_cents: number;
}

export interface ImportacaoFeita {
  lote: string;
  em: string;
  linhas: number;
  entradas_cents: number;
  saidas_cents: number;
  desfeita: boolean;
}

/** Tudo o que a tela de importar precisa para sugerir pessoa, conta e categoria de cada linha. */
export async function dadosImportacao() {
  const sb = await createClient();
  const [car, cat, pes, reg, con, imp] = await Promise.all([
    sb.from("fin_carteiras").select("*").eq("arquivada", false).order("ordem").order("nome"),
    sb.from("fin_categorias").select("*").eq("arquivada", false).order("nome"),
    sb.from("pessoas").select("id, nome, apelido").is("excluida_em", null).eq("arquivada", false).order("nome"),
    sb.from("fin_regras_import").select("chave, pessoa_id, categoria_id"),
    sb.from("contas_saldo").select("id, tipo, pessoa_id, descricao, restante_cents").is("cancelada_em", null).gt("restante_cents", 0),
    sb.from("fin_importados").select("lote, created_at, valor_cents, desfeito_em").order("created_at", { ascending: false }).limit(3000),
  ]);
  for (const r of [car, cat, pes, reg, con, imp]) if (r.error) throw new Error(r.error.message);
  // Modo pânico: as contas de negócio não aparecem para casar com o extrato.
  if (await emPanico()) {
    const { data: neg } = await sb.from("contas").select("id").eq("panico", true);
    const fora = new Set((neg ?? []).map((x) => x.id as string));
    con.data = (con.data ?? []).filter((x) => !fora.has(x.id as string));
  }

  const lotes = new Map<string, ImportacaoFeita>();
  for (const i of imp.data ?? []) {
    const l = lotes.get(i.lote) ?? { lote: i.lote, em: i.created_at, linhas: 0, entradas_cents: 0, saidas_cents: 0, desfeita: !!i.desfeito_em };
    l.linhas++;
    if (i.valor_cents > 0) l.entradas_cents += Number(i.valor_cents);
    else l.saidas_cents -= Number(i.valor_cents);
    lotes.set(i.lote, l);
  }
  return {
    carteiras: (car.data ?? []) as Carteira[],
    categorias: (cat.data ?? []) as Categoria[],
    pessoas: (pes.data ?? []) as { id: string; nome: string; apelido: string | null }[],
    regras: (reg.data ?? []) as { chave: string; pessoa_id: string | null; categoria_id: string | null }[],
    contas: ((con.data ?? []) as ContaAberta[]).map((c) => ({ ...c, restante_cents: Number(c.restante_cents) })),
    historico: [...lotes.values()].slice(0, 30),
  };
}
