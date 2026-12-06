"use server";

import { formatBRL } from "@ct/core";
import { createClient } from "@/lib/supabase/server";
import { situacaoPanico } from "@/lib/panico-servidor";
import { MODULOS } from "@/modules/registry";
import { formatData, hojeISO } from "@/lib/datas";
import type { ResultadoBusca } from "./tipos";

/** Tira acento e caixa, para "joao" achar "João". */
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
/** Texto seguro para o ilike (sem curingas digitados). */
const like = (s: string) => `%${s.replace(/[\\%_,()]/g, " ").trim()}%`;

/** "12/11", "12/11/2026", "2026-11-12" → "2026-11-12" (sem ano = ano atual). */
function dataDigitada(q: string): string | null {
  const iso = q.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return q;
  const br = q.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (!br) return null;
  const ano = br[3] ? (br[3].length === 2 ? `20${br[3]}` : br[3]) : hojeISO().slice(0, 4);
  const d = `${ano}-${br[2]!.padStart(2, "0")}-${br[1]!.padStart(2, "0")}`;
  return Number.isNaN(new Date(`${d}T12:00:00Z`).getTime()) ? null : d;
}

/**
 * Busca em tudo de uma vez: telas, pessoas, produtos, vendas, contas e lembretes.
 * Aceita nome/descrição, número ("#12" ou "12") e data ("12/11"). No modo pânico, o que está escondido não aparece.
 */
export async function buscar(texto: string): Promise<ResultadoBusca[]> {
  const q = texto.trim().slice(0, 80);
  if (q.length < 2 && !/^#?\d+$/.test(q)) return [];
  const pan = await situacaoPanico();
  const ve = (slug: string) => !(pan.ativo && pan.somem.has(slug));
  const sb = await createClient();
  const nq = norm(q);
  const numero = q.match(/^#?(\d{1,7})$/)?.[1];
  const data = dataDigitada(q);
  const out: ResultadoBusca[] = [];

  // Telas do app.
  for (const m of MODULOS) {
    if (!m.pronto || !ve(m.slug) || !(norm(m.label).includes(nq) || norm(m.resumo).includes(nq))) continue;
    out.push({ grupo: "Telas", titulo: m.label, sub: m.resumo, href: `/${m.slug}` });
  }

  const tarefas: PromiseLike<void>[] = [];

  if (ve("pessoas") && !numero && !data) {
    tarefas.push(
      sb
        .from("pessoas")
        .select("id, nome, tipo, telefone")
        .or(`nome.ilike.${like(q)},telefone.ilike.${like(q)}`)
        .order("nome")
        .limit(8)
        .then(({ data: r }) => {
          for (const p of r ?? []) out.push({ grupo: "Pessoas", titulo: p.nome, sub: p.telefone ?? p.tipo, href: `/pessoas/${p.id}` });
        }),
    );
  }

  if (ve("produtos") && !numero && !data) {
    tarefas.push(
      sb
        .from("produtos")
        .select("id, nome, categoria")
        .or(`nome.ilike.${like(q)},categoria.ilike.${like(q)}`)
        .order("nome")
        .limit(8)
        .then(({ data: r }) => {
          for (const p of r ?? []) out.push({ grupo: "Produtos", titulo: p.nome, sub: p.categoria ?? "", href: `/produtos/${p.id}` });
        }),
    );
  }

  if (ve("vendas") && (numero || data)) {
    let qv = sb.from("vendas").select("id, numero, data, total_cents, brinde, cancelada_em, cliente:pessoas(nome)").order("data", { ascending: false }).limit(10);
    qv = numero ? qv.eq("numero", Number(numero)) : qv.gte("data", `${data}T00:00:00-03:00`).lt("data", `${data}T23:59:59.999-03:00`);
    tarefas.push(
      qv.then(({ data: r }) => {
        for (const v of (r ?? []) as unknown as { id: string; numero: number; data: string; total_cents: number; brinde: boolean; cancelada_em: string | null; cliente: { nome: string } | null }[]) {
          out.push({
            grupo: "Vendas",
            titulo: `Venda #${v.numero}${v.cliente ? ` · ${v.cliente.nome}` : ""}`,
            sub: `${formatData(hojeISO(new Date(v.data)))} · ${v.brinde ? "brinde" : formatBRL(v.total_cents)}${v.cancelada_em ? " · cancelada" : ""}`,
            href: `/vendas/${v.id}`,
          });
        }
      }),
    );
  }

  if (ve("contas")) {
    let qc = sb
      .from("contas_saldo")
      .select("id, numero, tipo, descricao, restante_cents, cancelada_em, panico, created_at, pessoa:pessoas(nome)")
      .order("created_at", { ascending: false })
      .limit(10);
    if (numero) qc = qc.eq("numero", Number(numero));
    else if (data) qc = qc.gte("created_at", `${data}T00:00:00-03:00`).lt("created_at", `${data}T23:59:59.999-03:00`);
    else qc = qc.ilike("descricao", like(q));
    if (pan.ativo) qc = qc.eq("panico", false);
    tarefas.push(
      qc.then(({ data: r }) => {
        for (const c of (r ?? []) as unknown as { id: string; numero: number; tipo: string; descricao: string; restante_cents: number; cancelada_em: string | null; pessoa: { nome: string } | null }[]) {
          out.push({
            grupo: "Contas",
            titulo: `#${c.numero} ${c.descricao}`,
            sub: `${c.tipo === "receber" ? "Me devem" : "Eu devo"}${c.pessoa ? ` · ${c.pessoa.nome}` : ""} · ${c.cancelada_em ? "cancelada" : c.restante_cents > 0 ? `falta ${formatBRL(c.restante_cents)}` : "quitada"}`,
            href: `/contas/${c.id}`,
          });
        }
      }),
    );
  }

  if (ve("calendario") && !numero) {
    let ql = sb.from("lembretes").select("id, titulo, data, concluido_em").order("data", { ascending: false }).limit(8);
    ql = data ? ql.eq("data", data) : ql.ilike("titulo", like(q));
    tarefas.push(
      ql.then(({ data: r }) => {
        for (const l of r ?? [])
          out.push({ grupo: "Lembretes", titulo: l.titulo, sub: `${formatData(l.data)}${l.concluido_em ? " · feito" : ""}`, href: `/calendario?dia=${l.data}` });
      }),
    );
  }

  await Promise.all(tarefas);
  const ordem = ["Telas", "Pessoas", "Produtos", "Vendas", "Contas", "Lembretes"];
  return out.sort((a, b) => ordem.indexOf(a.grupo) - ordem.indexOf(b.grupo));
}
