import "server-only";
import { emPanico } from "@/lib/panico-servidor";
import { formatBRL, formatGrams } from "@ct/core";
import { formatData } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";
import { DIAS_CURTOS, type HorarioEntrega } from "./tipos";

export type CategoriaEvento = "venda" | "entrega" | "dinheiro" | "estoque" | "indicacao" | "cadastro" | "anotacao" | "lembrete";

export interface EventoPessoa {
  id: string;
  em: string;
  /** Só a data importa (sem hora). */
  soData?: boolean;
  cat: CategoriaEvento;
  icone: string;
  texto: string;
  detalhe?: string;
  /** Dinheiro do seu ponto de vista: entra (recebeu), sai (pagou) ou neutro. */
  valor?: { cents: number; sentido: "entra" | "sai" | "neutro" };
  link?: string;
  anotacao?: { id: string; tipo: string; texto: string; em: string };
  tom?: "ruim";
  /** Cancelado/estornado depois: aparece riscado e não entra nos totais. */
  anulado?: boolean;
}

export const ANOTACAO: Record<string, { icone: string; rotulo: string; frase: string }> = {
  presente: { icone: "🎁", rotulo: "Me deu algo", frase: "Te deu" },
  favor: { icone: "🤝", rotulo: "Me ajudou", frase: "Te ajudou" },
  contato: { icone: "💬", rotulo: "Conversa", frase: "Conversaram" },
  problema: { icone: "⚠️", rotulo: "Problema", frase: "Problema" },
  anotacao: { icone: "📝", rotulo: "Anotação", frase: "Anotação" },
};

const FORMA: Record<string, string> = {
  pix: "Pix",
  dinheiro: "dinheiro",
  cartao: "cartão",
  transferencia: "transferência",
  outro: "outro meio",
  produto: "em produto",
  credito: "com crédito",
};

const itensTexto = (xs: { quantidade_dg: number; produto: { nome: string } | null }[]) =>
  xs.map((i) => `${i.produto?.nome ?? "?"} ${formatGrams(i.quantidade_dg)}`).join(", ");

const vazio = (v: unknown) => v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length);

/** Campos da pessoa que viram "Você mudou X de A para B". */
const CAMPOS: [string, string, (v: unknown, nomes: Map<string, string>) => string][] = [
  ["nome", "o nome", (v) => `"${v}"`],
  ["apelido", "o apelido", (v) => (vazio(v) ? "vazio" : `"${v}"`)],
  ["telefone", "o telefone", (v) => (vazio(v) ? "vazio" : String(v))],
  ["tipo", "o tipo", (v) => String(v)],
  ["endereco", "o endereço", (v) => (vazio(v) ? "vazio" : `"${v}"`)],
  ["referencia", "o ponto de referência", (v) => (vazio(v) ? "vazio" : `"${v}"`)],
  ["aniversario", "o aniversário", (v) => (vazio(v) ? "vazio" : formatData(String(v)).slice(0, 5))],
  ["indicado_por", "quem indicou", (v, n) => (vazio(v) ? "ninguém" : (n.get(String(v)) ?? "outra pessoa"))],
  ["flags", "as marcações", (v) => (vazio(v) ? "nenhuma" : (v as string[]).join(", "))],
  [
    "horarios_entrega",
    "os horários de entrega",
    (v) => (vazio(v) ? "nenhum" : (v as HorarioEntrega[]).map((h) => `${h.dias.map((d) => DIAS_CURTOS[d]).join("/")} ${h.de}–${h.ate}`).join("; ")),
  ],
  ["observacoes", "as observações", (v) => (vazio(v) ? "vazio" : `"${String(v).slice(0, 60)}"`)],
];

/** Tudo que já rolou entre você e a pessoa, de todas as áreas, numa lista só. */
export async function linhaDoTempo(pessoaId: string): Promise<EventoPessoa[]> {
  const sb = await createClient();
  const [pessoa, vendas, comoEntregador, comoCliente, contas, lotes, creditos, indicados, historico, anotacoes, nomes, lembretes] = await Promise.all([
    sb.from("pessoas").select("created_at, indicado_por, indicado_em").eq("id", pessoaId).maybeSingle(),
    sb
      .from("vendas")
      .select("id, numero, data, total_cents, frete_cents, brinde, tipo, pagamento, cancelada_em, itens:venda_itens(quantidade_dg, produto:produtos(nome))")
      .eq("cliente_id", pessoaId),
    sb
      .from("entregas")
      .select("id, venda_id, status, feita_em, nota, custo_entregador_cents, created_at, venda:vendas(numero, cancelada_em, cliente:pessoas(nome))")
      .eq("entregador_id", pessoaId),
    sb
      .from("entregas")
      .select("id, venda_id, modo, status, feita_em, nota, venda:vendas!inner(numero, cliente_id, cancelada_em)")
      .eq("venda.cliente_id", pessoaId)
      .eq("status", "feita"),
    sb.from("contas").select("id, numero, tipo, origem, descricao, panico").eq("pessoa_id", pessoaId),
    sb
      .from("lotes")
      .select("id, data_compra, created_at, quantidade_dg, custo_total_cents, pagamento, produto_id, produto:produtos(nome)")
      .eq("fornecedor_id", pessoaId),
    sb.from("entregador_creditos").select("id, valor_cents, motivo, em").eq("pessoa_id", pessoaId),
    sb.from("pessoas").select("id, nome, indicado_em, created_at").eq("indicado_por", pessoaId),
    sb.from("historico").select("id, acao, antes, depois, em").eq("registro_id", pessoaId).eq("acao", "alterou"),
    sb.from("pessoa_anotacoes").select("id, tipo, texto, em").eq("pessoa_id", pessoaId),
    sb.from("pessoas").select("id, nome"),
    sb.from("lembretes").select("id, titulo, data, hora, concluido_em, created_at, conclusoes:lembrete_conclusoes(id, data, em)").eq("pessoa_id", pessoaId),
  ]);

  const nome = new Map(((nomes.data ?? []) as { id: string; nome: string }[]).map((p) => [p.id, p.nome]));
  const out: EventoPessoa[] = [];

  // Cadastro e indicação
  if (pessoa.data) {
    out.push({ id: "cad", em: pessoa.data.created_at, cat: "cadastro", icone: "🪪", texto: "Você cadastrou a pessoa" });
    if (pessoa.data.indicado_por)
      out.push({
        id: "indpor",
        em: `${pessoa.data.indicado_em ?? pessoa.data.created_at.slice(0, 10)}T12:00:00-03:00`,
        soData: true,
        cat: "indicacao",
        icone: "🤝",
        texto: `Foi indicado por ${nome.get(pessoa.data.indicado_por) ?? "alguém"}`,
        link: `/pessoas/${pessoa.data.indicado_por}`,
      });
  }
  for (const i of (indicados.data ?? []) as { id: string; nome: string; indicado_em: string | null; created_at: string }[])
    out.push({
      id: `ind-${i.id}`,
      em: `${i.indicado_em ?? i.created_at.slice(0, 10)}T12:00:00-03:00`,
      soData: true,
      cat: "indicacao",
      icone: "🤝",
      texto: `Indicou ${i.nome}`,
      link: `/pessoas/${i.id}`,
    });

  // Vendas, brindes, compras de colaborador e pagamentos em produto
  type V = {
    id: string;
    numero: number;
    data: string;
    total_cents: number;
    frete_cents: number;
    brinde: boolean;
    tipo: string;
    pagamento: string;
    cancelada_em: string | null;
    itens: { quantidade_dg: number; produto: { nome: string } | null }[];
  };
  for (const v of (vendas.data ?? []) as unknown as V[]) {
    const it = itensTexto(v.itens);
    const base = { em: v.data, link: `/vendas/${v.id}`, cat: "venda" as const };
    if (v.brinde) out.push({ ...base, id: `v-${v.id}`, icone: "🎀", texto: `Ganhou brinde: ${it}`, detalhe: `Brinde #${v.numero}` });
    else if (v.tipo === "pagamento_entrega")
      out.push({
        ...base,
        id: `v-${v.id}`,
        cat: "dinheiro",
        icone: "📦",
        texto: `Recebeu em produto pelas entregas: ${it}`,
        detalhe: `#${v.numero}`,
        valor: { cents: v.total_cents, sentido: "sai" },
        anulado: !!v.cancelada_em,
      });
    else
      out.push({
        ...base,
        id: `v-${v.id}`,
        icone: "🛒",
        texto: `${v.tipo === "colaborador" ? "Comprou como colaborador" : "Comprou"}: ${it}`,
        detalhe: [`Venda #${v.numero}`, v.pagamento === "fiado" ? "fiado" : null, v.frete_cents ? `+ frete ${formatBRL(v.frete_cents)}` : null]
          .filter(Boolean)
          .join(" · "),
        valor: { cents: v.total_cents + v.frete_cents, sentido: "entra" },
        anulado: !!v.cancelada_em,
      });
    if (v.cancelada_em)
      out.push({ id: `vc-${v.id}`, em: v.cancelada_em, cat: "venda", icone: "↩️", texto: `Venda #${v.numero} cancelada`, link: `/vendas/${v.id}`, tom: "ruim" });
  }

  // Entregas que ele fez (entregador)
  type EE = {
    id: string;
    venda_id: string;
    status: string;
    feita_em: string | null;
    nota: number | null;
    custo_entregador_cents: number;
    created_at: string;
    venda: { numero: number; cancelada_em: string | null; cliente: { nome: string } | null } | null;
  };
  for (const e of (comoEntregador.data ?? []) as unknown as EE[]) {
    if (e.venda?.cancelada_em) continue;
    const para = e.venda?.cliente?.nome ? ` para ${e.venda.cliente.nome}` : "";
    out.push({
      id: `ee-${e.id}`,
      em: e.feita_em ?? e.created_at,
      cat: "entrega",
      icone: "🛵",
      texto: e.status === "feita" ? `Entregou a venda #${e.venda?.numero}${para}` : `Vai entregar a venda #${e.venda?.numero}${para} (pendente)`,
      detalhe: [e.custo_entregador_cents ? `cobrou ${formatBRL(e.custo_entregador_cents)}` : null, e.nota ? "★".repeat(e.nota) : null]
        .filter(Boolean)
        .join(" · "),
      link: `/vendas/${e.venda_id}`,
    });
  }

  // Entregas/retiradas que ele recebeu (cliente)
  type EC = { id: string; venda_id: string; modo: string; feita_em: string; nota: number | null; venda: { numero: number; cancelada_em: string | null } };
  for (const e of (comoCliente.data ?? []) as unknown as EC[]) {
    if (e.venda.cancelada_em) continue;
    out.push({
      id: `ec-${e.id}`,
      em: e.feita_em,
      cat: "entrega",
      icone: e.modo === "entrega" ? "📬" : "🏃",
      texto: e.modo === "entrega" ? `Recebeu a entrega da venda #${e.venda.numero}` : `Retirou a venda #${e.venda.numero}`,
      detalhe: e.nota ? "★".repeat(e.nota) : undefined,
      link: `/vendas/${e.venda_id}`,
    });
  }

  // Contas: dívidas, pagamentos, remarcações
  const emPanicoAgora = await emPanico();
  const cs = ((contas.data ?? []) as { id: string; numero: number; tipo: "receber" | "pagar"; origem: string; descricao: string; panico: boolean }[]).filter((c) => !(emPanicoAgora && c.panico));
  if (cs.length) {
    const porId = new Map(cs.map((c) => [c.id, c]));
    const ids = cs.map((c) => c.id);
    const [{ data: evs }, { data: pags }] = await Promise.all([
      sb.from("conta_eventos").select("id, conta_id, tipo, dados, em").in("conta_id", ids),
      sb.from("pagamentos").select("id, estornado_em").in("conta_id", ids),
    ]);
    const estornados = new Set(((pags ?? []) as { id: string; estornado_em: string | null }[]).filter((x) => x.estornado_em).map((x) => x.id));
    for (const ev of (evs ?? []) as { id: number; conta_id: string; tipo: string; dados: Record<string, unknown>; em: string }[]) {
      const c = porId.get(ev.conta_id)!;
      const d = ev.dados;
      const base = { id: `ce-${ev.id}`, em: ev.em, cat: "dinheiro" as const, link: `/contas/${c.id}`, detalhe: `Conta #${c.numero} · ${c.descricao}` };
      const valor = Number(d.valor ?? 0);
      if (ev.tipo === "criada") {
        if (c.origem === "venda" || c.origem === "entrega") continue; // a venda/entrega já conta
        out.push({
          ...base,
          icone: c.tipo === "receber" ? "📒" : "🧾",
          texto: c.tipo === "receber" ? `Ficou te devendo ${formatBRL(valor)}` : `Você ficou devendo ${formatBRL(valor)}`,
        });
      } else if (ev.tipo === "pagamento" || ev.tipo === "pagamento_reativado") {
        const forma = FORMA[String(d.forma ?? "")] ?? "";
        // Em produto/crédito: o valor já aparece no pagamento em produto ou no crédito; aqui não soma de novo.
        const jaContado = d.forma === "produto" || d.forma === "credito";
        out.push({
          ...base,
          icone: "💸",
          texto: c.tipo === "receber" ? `Te pagou ${formatBRL(valor)}${forma ? ` (${forma})` : ""}` : `Você pagou ${formatBRL(valor)}${forma ? ` (${forma})` : ""}`,
          valor: { cents: valor, sentido: jaContado ? "neutro" : c.tipo === "receber" ? "entra" : "sai" },
          anulado: estornados.has(String(d.pagamento_id)),
        });
      } else if (ev.tipo === "estorno") {
        out.push({ ...base, icone: "↩️", texto: `Pagamento de ${formatBRL(valor)} estornado`, tom: "ruim" });
      } else if (ev.tipo === "remarcada" || ev.tipo === "data_definida") {
        out.push({
          ...base,
          icone: "📅",
          texto: `Prazo ${ev.tipo === "remarcada" ? "remarcado" : "definido"} para ${formatData(String(d.para))}`,
          detalhe: [base.detalhe, d.motivo ? `motivo: ${d.motivo}` : null].filter(Boolean).join(" · "),
        });
      } else if (ev.tipo === "cancelada" || ev.tipo === "reativada") {
        out.push({ ...base, icone: ev.tipo === "cancelada" ? "✖️" : "↪️", texto: `Conta ${ev.tipo}`, tom: ev.tipo === "cancelada" ? "ruim" : undefined });
      }
    }
  }

  // Estoque que você comprou dele (fornecedor)
  type L = { id: string; data_compra: string; quantidade_dg: number; custo_total_cents: number; pagamento: string; produto_id: string; produto: { nome: string } | null };
  for (const l of (lotes.data ?? []) as unknown as L[])
    out.push({
      id: `l-${l.id}`,
      em: `${l.data_compra}T12:00:00-03:00`,
      soData: true,
      cat: "estoque",
      icone: "📥",
      texto: `Você comprou ${formatGrams(l.quantidade_dg)} de ${l.produto?.nome ?? "produto"}`,
      detalhe: l.pagamento === "prazo" ? "a prazo" : "à vista",
      valor: { cents: l.custo_total_cents, sentido: "sai" },
      link: `/produtos/${l.produto_id}`,
    });

  // Crédito de entregador
  for (const c of (creditos.data ?? []) as { id: string; valor_cents: number; motivo: string; em: string }[])
    out.push({
      id: `cr-${c.id}`,
      em: c.em,
      cat: "dinheiro",
      icone: c.valor_cents > 0 ? "🪙" : "🔻",
      texto: c.valor_cents > 0 ? `Ficou com ${formatBRL(c.valor_cents)} de crédito` : `Usou ${formatBRL(-c.valor_cents)} de crédito`,
      detalhe: c.motivo,
    });

  // Alterações no cadastro
  for (const h of (historico.data ?? []) as { id: number; antes: Record<string, unknown> | null; depois: Record<string, unknown> | null; em: string }[]) {
    const a = h.antes ?? {};
    const d = h.depois ?? {};
    for (const [k, rot, fmt] of CAMPOS) {
      if (JSON.stringify(a[k] ?? null) === JSON.stringify(d[k] ?? null)) continue;
      out.push({ id: `h-${h.id}-${k}`, em: h.em, cat: "cadastro", icone: "✏️", texto: `Você mudou ${rot}`, detalhe: `de ${fmt(a[k], nome)} para ${fmt(d[k], nome)}` });
    }
  }

  // Anotações livres
  for (const n of (anotacoes.data ?? []) as { id: string; tipo: string; texto: string; em: string }[]) {
    const t = ANOTACAO[n.tipo] ?? ANOTACAO.anotacao!;
    out.push({ id: `n-${n.id}`, em: n.em, cat: "anotacao", icone: t.icone, texto: `${t.frase}: ${n.texto}`, anotacao: n, tom: n.tipo === "problema" ? "ruim" : undefined });
  }

  // Lembretes ligados à pessoa
  type LB = { id: string; titulo: string; data: string; hora: string | null; concluido_em: string | null; created_at: string; conclusoes: { id: string; data: string; em: string }[] };
  for (const l of (lembretes.data ?? []) as LB[]) {
    out.push({ id: `lb-${l.id}`, em: l.created_at, cat: "lembrete", icone: "⏰", texto: `Lembrete: ${l.titulo}`, detalhe: `para ${formatData(l.data)}${l.hora ? ` ${l.hora.slice(0, 5)}` : ""}`, link: `/calendario?dia=${l.data}` });
    for (const c of l.conclusoes ?? [])
      out.push({ id: `lbc-${c.id}`, em: c.em, cat: "lembrete", icone: "✅", texto: `Feito: ${l.titulo}`, detalhe: `do dia ${formatData(c.data)}` });
  }

  return out.sort((x, y) => (x.em < y.em ? 1 : x.em > y.em ? -1 : 0));
}
