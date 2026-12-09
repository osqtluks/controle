import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { bonusIndicacao, brindeDoMes, descreverBonus, rankingIndicacoes } from "@ct/core";
import { Cabecalho } from "@/components/ui/pagina";
import { hojeISO } from "@/lib/datas";
import { dadosIndicacoes } from "@/modules/pessoas/dados";
import { descreverHorario, margemDe } from "@/modules/pessoas/tipos";
import { listarProdutos, lotesDisponiveis } from "@/modules/produtos/dados";
import { NovaVenda } from "@/modules/vendas/componentes/nova-venda";
import { lerRegras } from "@/modules/ajustes/dados";
import { clientePromo, listarPromocoes, usosPromocoes } from "@/modules/promocoes/dados";
import { paraCore } from "@/modules/promocoes/tipos";
import type { InfoCliente, InicialVenda } from "@/modules/vendas/tipos";
import { DG_POR_GRAMA } from "@ct/core";
import { obterVenda, saidasDaVenda } from "@/modules/vendas/dados";
import { entregaDaVenda, listarEntregadores } from "@/modules/entregas/dados";
import { dadosDaVendaNaoConcluida, vendasNaoConcluidas } from "@/modules/rascunhos/dados";
import { VendasNaoConcluidas } from "@/modules/rascunhos/componentes/vendas-nao-concluidas";
import type { EstadoNovaVenda } from "@/modules/vendas/componentes/nova-venda";
import { lerGrupos } from "@/modules/grupos/dados";

const virgula = (n: number) => String(n).replace(".", ",");
const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** "Corrigir venda": monta o formulário com a venda antiga e devolve as gramas dela ao estoque disponível. */
async function preparaCorrecao(id: string) {
  const v = await obterVenda(id);
  if (!v || v.cancelada_em || v.brinde || v.tipo === "pagamento_entrega") return null;
  const [{ saidas, tevePromocao }, ent] = await Promise.all([saidasDaVenda(id), entregaDaVenda(id)]);
  const inicial: InicialVenda = {
    venda: { id: v.id, numero: v.numero },
    dia: hojeISO(new Date(v.data)),
    cliente_id: v.cliente_id,
    pagamento: v.pagamento,
    obs: v.observacoes ?? "",
    itens: v.itens.map((i) => {
      // desconto de promoção virou "R$ fixo" no item; não repetir (a promoção é recalculada)
      const soPromo = tevePromocao && i.desconto_tipo === "fixed" && i.desconto_valor === i.desconto_cents;
      const tipo = soPromo ? "none" : i.desconto_tipo;
      const valor =
        tipo === "none" ? "" : tipo === "percent" ? virgula(i.desconto_valor / 100) : reais(i.desconto_valor);
      return { produto_id: i.produto_id, quantidade: virgula(i.quantidade_dg / DG_POR_GRAMA), desconto: { tipo, valor } };
    }),
    geral:
      v.desconto_geral_tipo === "cupom" && v.cupom_codigo
        ? { modo: "cupom", codigo: v.cupom_codigo }
        : v.desconto_geral_tipo === "percent"
          ? { modo: "percent", valor: virgula(v.desconto_geral_bps / 100) }
          : null,
    entrega: ent ? { modo: ent.modo, entregador_id: ent.entregador_id, frete: v.frete_cents ? reais(v.frete_cents) : "" } : null,
    colaborador: v.tipo === "colaborador",
    tevePromocao,
  };
  return { inicial, saidas };
}

export const metadata: Metadata = { title: "Nova venda" };

type Busca = { cliente?: string; corrigir?: string; rascunho?: string };

async function Form({ searchParams }: { searchParams: Promise<Busca> }) {
  await connection();
  const hoje = hojeISO();
  const [produtosBase, ind, lotes, sp, regras, promos, usosPromo, abertas, grupos] = await Promise.all([
    listarProdutos(),
    dadosIndicacoes(),
    lotesDisponiveis(),
    searchParams,
    lerRegras(),
    listarPromocoes(),
    usosPromocoes(),
    vendasNaoConcluidas(false),
    lerGrupos(),
  ]);
  const entregadores = await listarEntregadores();
  const uuid = (x?: string) => (x && /^[0-9a-f-]{36}$/i.test(x) ? x : null);
  const rasc = !sp.corrigir && uuid(sp.rascunho) ? await dadosDaVendaNaoConcluida(uuid(sp.rascunho)!) : null;
  if (sp.rascunho && !sp.corrigir && !rasc) {
    return <p className="rounded-xl border border-line bg-card p-4 text-sm text-muted">Essa venda não concluída não existe mais (foi registrada ou excluída).</p>;
  }
  const outras = abertas.filter((r) => r.id !== rasc?.id);
  const correcao = sp.corrigir && /^[0-9a-f-]{36}$/i.test(sp.corrigir) ? await preparaCorrecao(sp.corrigir) : null;
  if (sp.corrigir && !correcao) {
    return <p className="rounded-xl border border-line bg-card p-4 text-sm text-muted">Essa venda não pode ser corrigida (cancelada, brinde ou pagamento ao entregador).</p>;
  }
  let produtos = produtosBase;
  if (correcao) {
    // As gramas da venda antiga voltam ao disponível (é o que acontece ao salvar a correção).
    const volta = new Map<string, number>();
    for (const s of correcao.saidas) {
      volta.set(s.produtoId, (volta.get(s.produtoId) ?? 0) + s.dg);
      const fila = (lotes[s.produtoId] ??= []);
      const l = fila.find((x) => x.loteId === s.loteId);
      if (l) {
        l.restanteDg += s.dg;
        l.restanteCustoCents += s.custoCents;
      } else fila.unshift({ loteId: s.loteId, restanteDg: s.dg, restanteCustoCents: s.custoCents });
    }
    produtos = produtosBase.map((p) => (volta.has(p.id) ? { ...p, estoque_dg: p.estoque_dg + volta.get(p.id)! } : p));
  }
  const clientes = ind.pessoas.filter((p) => p.tipo !== "fornecedor");
  const top = new Set(
    rankingIndicacoes(ind.base, ind.vendas, hoje, regras)
      .filter((l) => l.posicao !== null && l.posicao <= 3)
      .map((l) => l.id),
  );

  const info: Record<string, InfoCliente> = {};
  for (const p of clientes) {
    const b = top.has(p.id) ? bonusIndicacao(p.id, ind.base, ind.vendas, hoje, regras) : null;
    const br = brindeDoMes(ind.compras.get(p.id) ?? [], hoje, regras);
    info[p.id] = {
      bonusBps: b?.totalBps ?? 0,
      bonusTexto: b ? descreverBonus(b) : "",
      comprasNoMes: br.comprasNoMes,
      brindeGanho: br.ganhou,
      brindeEntregue: br.entregue,
      brindeAlvo: br.alvo,
      promo: clientePromo(p.id, ind.compras.get(p.id) ?? [], p.flags),
      horarios: p.horarios_entrega.map(descreverHorario),
      endereco: p.endereco,
      colaboradorBps: p.flags.includes("colaborador") ? margemDe(p, "colaborador", regras) : null,
    };
  }
  const inicial = sp.cliente && clientes.some((c) => c.id === sp.cliente) ? sp.cliente : null;

  return (
    <>
      {!correcao && outras.length > 0 && (
        <details className="mb-4 rounded-xl border border-amber-400/30 bg-amber-400/5 p-3" open={!rasc}>
          <summary className="cursor-pointer text-sm font-medium text-amber-100">
            {outras.length === 1 ? "1 venda ficou pela metade" : `${outras.length} vendas ficaram pela metade`}: continuar, arquivar ou excluir
          </summary>
          <div className="mt-3">
            <VendasNaoConcluidas itens={outras} />
          </div>
        </details>
      )}
      <NovaVenda
      // Um formulário (e uma chave anti-duplicação) por endereço: corrigir a venda X, continuar o rascunho Y ou venda nova.
      // Antes, "corrigir" e "nova" tinham a mesma key: a tela era reaproveitada com a chave da venda anterior e o banco
      // devolvia a venda antiga em vez de criar a nova (09/12/2026).
      key={`${sp.corrigir ?? ""}|${rasc?.id ?? ""}|${sp.cliente ?? ""}`}
      rascunho={rasc ? { id: rasc.id, dados: rasc.dados as Partial<EstadoNovaVenda> | null } : null}
      produtos={produtos}
      clientes={clientes.map((c) => ({ id: c.id, nome: c.nome }))}
      lotes={lotes}
      infoClientes={info}
      clienteInicial={inicial}
      entregadores={entregadores}
      promocoes={promos.filter((x) => x.ativa).map(paraCore)}
      usosPromo={usosPromo}
      inicial={correcao?.inicial ?? null}
      grupos={grupos}
      />
    </>
  );
}

export default function NovaVendaPage({ searchParams }: PageProps<"/vendas/nova">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Cabecalho titulo="Nova venda" voltar="/vendas" />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl border border-line bg-card" />}>
        <Form searchParams={searchParams as Promise<Busca>} />
      </Suspense>
    </div>
  );
}
