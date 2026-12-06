import "server-only";
import { emPanico, situacaoPanico } from "@/lib/panico-servidor";
import { rotaEscondida } from "@/lib/panico-cookie";
import { aniversarioNoAno, formatBRL, ocorrencias, perfilCliente, somarDias, type Repeticao } from "@ct/core";
import { FUSO } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";
import { comprasPorCliente } from "@/modules/pessoas/dados";
import { CAMPOS_LEMBRETE, type EventoAgenda, type Lembrete } from "./tipos";

const diaDe = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: FUSO });
const horaDe = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });

export async function listarLembretes(): Promise<Lembrete[]> {
  const sb = await createClient();
  const { data, error } = await sb.from("lembretes").select(CAMPOS_LEMBRETE).order("data").order("hora", { nullsFirst: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Lembrete[];
}

/** Lembretes abertos até hoje (atrasados + de hoje), para o Painel. */
export async function lembretesDeHoje(hoje: string): Promise<Lembrete[]> {
  const sb = await createClient();
  const { data, error } = await sb
    .from("lembretes")
    .select(CAMPOS_LEMBRETE)
    .is("concluido_em", null)
    .lte("data", hoje)
    .order("data")
    .order("hora", { nullsFirst: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Lembrete[];
}

export async function lerAvisos(): Promise<{ resumo_ativo: boolean; resumo_hora: string }> {
  const sb = await createClient();
  const { data } = await sb.from("preferencias").select("avisos").maybeSingle();
  const a = (data?.avisos ?? {}) as { resumo_ativo?: boolean; resumo_hora?: string };
  return { resumo_ativo: a.resumo_ativo ?? true, resumo_hora: a.resumo_hora ?? "20:00" };
}

/** Tudo que cai em cada dia do período: contas, entregas, lembretes, aniversários, previsões e vendas. */
export async function eventosDoPeriodo(de: string, ate: string, hoje: string): Promise<EventoAgenda[]> {
  const sb = await createClient();
  const ini = `${de}T00:00:00-03:00`;
  const fim = `${somarDias(ate, 1)}T00:00:00-03:00`;
  const [parcelas, entregasPend, entregasFeitas, pessoas, lembretes, conclusoes, vendas, compras] = await Promise.all([
    sb.from("parcelas_saldo").select("id, conta_id, numero, valor_cents, restante_cents, vencimento_atual, dias_remarcados").gte("vencimento_atual", de).lte("vencimento_atual", ate),
    sb.from("entregas").select("id, venda_id, modo, created_at, venda:vendas!inner(numero, cancelada_em, cliente:pessoas(nome)), entregador:pessoas!entregas_entregador_id_fkey(nome)").eq("status", "pendente").is("venda.cancelada_em", null),
    sb.from("entregas").select("id, venda_id, modo, feita_em, venda:vendas!inner(numero, cancelada_em, cliente:pessoas(nome))").eq("status", "feita").gte("feita_em", ini).lt("feita_em", fim).is("venda.cancelada_em", null),
    sb.from("pessoas").select("id, nome, aniversario, tipo").eq("arquivada", false),
    sb.from("lembretes").select(CAMPOS_LEMBRETE).lte("data_base", ate),
    sb.from("lembrete_conclusoes").select("id, lembrete_id, data, em").gte("data", de).lte("data", ate),
    sb.from("vendas").select("data, total_cents, frete_cents").is("cancelada_em", null).eq("brinde", false).gte("data", ini).lt("data", fim),
    comprasPorCliente(),
  ]);

  const out: EventoAgenda[] = [];
  const alerta = (d: string, aberto: boolean) => (!aberto ? undefined : d < hoje ? ("atrasado" as const) : d === hoje ? ("hoje" as const) : undefined);

  // Parcelas (a receber / a pagar)
  const ps = (parcelas.data ?? []) as { id: string; conta_id: string; numero: number; valor_cents: number; restante_cents: number; vencimento_atual: string; dias_remarcados: number }[];
  if (ps.length) {
    const { data: contas } = await sb
      .from("contas")
      .select("id, numero, tipo, descricao, cancelada_em, panico, pessoa:pessoas(nome)")
      .in("id", [...new Set(ps.map((p) => p.conta_id))]);
    const porId = new Map(((contas ?? []) as unknown as { id: string; numero: number; tipo: "receber" | "pagar"; descricao: string; cancelada_em: string | null; panico: boolean; pessoa: { nome: string } | null }[]).map((c) => [c.id, c]));
    const panico = await emPanico();
    for (const p of ps) {
      const c = porId.get(p.conta_id);
      if (!c || c.cancelada_em || (panico && c.panico)) continue;
      const aberto = p.restante_cents > 0;
      out.push({
        id: `p-${p.id}`,
        data: p.vencimento_atual,
        camada: c.tipo,
        titulo: `${c.tipo === "receber" ? "Receber de" : "Pagar a"} ${c.pessoa?.nome ?? c.descricao}`,
        detalhe: `${formatBRL(aberto ? p.restante_cents : p.valor_cents)}${aberto ? "" : " · pago"} · Conta #${c.numero}${p.dias_remarcados > 0 ? ` · remarcada +${p.dias_remarcados}d` : ""}`,
        link: `/contas/${c.id}`,
        alerta: alerta(p.vencimento_atual, aberto),
        feito: !aberto,
      });
    }
  }

  // Entregas pendentes (no dia em que a venda foi feita, ou hoje se ficou para trás)
  for (const e of (entregasPend.data ?? []) as unknown as { id: string; venda_id: string; modo: string; created_at: string; venda: { numero: number; cliente: { nome: string } | null }; entregador: { nome: string } | null }[]) {
    const d = diaDe(e.created_at);
    out.push({
      id: `ep-${e.id}`,
      data: d < hoje ? hoje : d,
      hora: horaDe(e.created_at),
      camada: "entrega",
      titulo: `${e.modo === "entrega" ? "Entrega" : "Retirada"} pendente · ${e.venda.cliente?.nome ?? `Venda #${e.venda.numero}`}`,
      detalhe: e.entregador ? `com ${e.entregador.nome}` : undefined,
      link: "/entregas",
      alerta: d < hoje ? "atrasado" : "hoje",
    });
  }
  for (const e of (entregasFeitas.data ?? []) as unknown as { id: string; venda_id: string; modo: string; feita_em: string; venda: { numero: number; cliente: { nome: string } | null } }[])
    out.push({
      id: `ef-${e.id}`,
      data: diaDe(e.feita_em),
      hora: horaDe(e.feita_em),
      camada: "entrega",
      titulo: `${e.modo === "entrega" ? "Entregue" : "Retirou"} · ${e.venda.cliente?.nome ?? `Venda #${e.venda.numero}`}`,
      link: `/vendas/${e.venda_id}`,
      feito: true,
    });

  // Aniversários e previsão de volta
  const ps2 = (pessoas.data ?? []) as { id: string; nome: string; aniversario: string | null; tipo: string }[];
  const anos = [...new Set([Number(de.slice(0, 4)), Number(ate.slice(0, 4))])];
  for (const p of ps2) {
    if (p.aniversario)
      for (const a of anos) {
        const d = aniversarioNoAno(p.aniversario, a);
        if (d >= de && d <= ate) {
          const idade = Number(p.aniversario.slice(0, 4)) > 1900 ? a - Number(p.aniversario.slice(0, 4)) : null;
          out.push({ id: `an-${p.id}-${a}`, data: d, camada: "aniversario", titulo: `🎂 ${p.nome}`, detalhe: idade ? `${idade} anos` : undefined, link: `/pessoas/${p.id}` });
        }
      }
    if (p.tipo === "fornecedor") continue;
    const perfil = perfilCliente(compras.get(p.id) ?? [], hoje);
    const prev = perfil.previsaoProxima;
    if (prev && perfil.status !== "parado" && prev >= de && prev <= ate && prev >= hoje)
      out.push({
        id: `pv-${p.id}`,
        data: prev,
        camada: "previsao",
        titulo: `${p.nome} deve voltar`,
        detalhe: `compra a cada ~${perfil.intervaloMedio} dia(s)`,
        link: `/pessoas/${p.id}`,
      });
  }

  // Lembretes (com repetições) e conclusões
  const feitos = new Set(((conclusoes.data ?? []) as { lembrete_id: string; data: string }[]).map((c) => `${c.lembrete_id}|${c.data}`));
  for (const l of (lembretes.data ?? []) as unknown as Lembrete[]) {
    const datas = new Set<string>();
    // Ocorrências abertas: da data atual em diante (as anteriores já foram concluídas).
    if (!l.concluido_em) for (const d of ocorrencias(l.data_base, l.repetir as Repeticao, l.data > de ? l.data : de, ate)) if (d >= l.data) datas.add(d);
    for (const k of feitos) if (k.startsWith(`${l.id}|`)) datas.add(k.slice(l.id.length + 1));
    for (const d of datas) {
      const feito = feitos.has(`${l.id}|${d}`);
      out.push({
        id: `l-${l.id}-${d}`,
        data: d,
        hora: l.hora?.slice(0, 5) ?? null,
        camada: "lembrete",
        titulo: l.titulo,
        detalhe: [l.pessoa?.nome, l.detalhes].filter(Boolean).join(" · ") || undefined,
        alerta: feito ? undefined : alerta(d, true),
        feito,
        lembrete: feito ? undefined : d === l.data ? l : undefined,
      });
    }
  }

  // Vendas do dia (resumo)
  const porDia = new Map<string, { n: number; total: number }>();
  for (const v of (vendas.data ?? []) as { data: string; total_cents: number; frete_cents: number }[]) {
    const d = diaDe(v.data);
    const x = porDia.get(d) ?? { n: 0, total: 0 };
    x.n++;
    x.total += v.total_cents + v.frete_cents;
    porDia.set(d, x);
  }
  for (const [d, x] of porDia)
    out.push({ id: `vd-${d}`, data: d, camada: "vendas", titulo: `${x.n} venda(s)`, detalhe: formatBRL(x.total), link: "/vendas", feito: true });

  // Modo pânico: some tudo que é de um módulo escondido (pela camada e pelo link de cada item).
  const pan = await situacaoPanico();
  const DONO: Partial<Record<EventoAgenda["camada"], string>> = { receber: "contas", pagar: "contas", entrega: "entregas", aniversario: "pessoas", previsao: "pessoas", vendas: "vendas" };
  const visiveis = pan.ativo
    ? out.filter((e) => {
        const dono = DONO[e.camada];
        if (dono && pan.somem.has(dono)) return false;
        if (e.camada === "previsao" && pan.somem.has("vendas")) return false;
        return !(e.link && rotaEscondida(e.link.split(/[?#]/)[0]!, pan.somem));
      })
    : out;
  return visiveis.sort((a, b) => (a.data + (a.hora ?? "00:00")).localeCompare(b.data + (b.hora ?? "00:00")));
}
