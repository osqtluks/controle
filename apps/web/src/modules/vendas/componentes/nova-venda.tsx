"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { BadgePercent, Check, Clock, Gift, ImageOff, Plus, Ticket, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import {
  avaliarPromocoes,
  type Promocao,
  calcularItem,
  consumirFifo,
  descontoGeral,
  formatBps,
  formatBRL,
  formatGrams,
  formatLucro,
  parseBRL,
  parseGrams,
  precoCustoMais,
  ordenarFaixas,
  ratear,
  rotuloFaixa,
  type ItemCalculado,
  type SaldoDeLote,
  DG_POR_GRAMA,
  dgToGrams,
} from "@ct/core";
import { Campo, Input, Textarea } from "@/components/ui/form";
import { entradaParaEnvio, PlanoPagamento, REGRA_INICIAL, regraParaEnvio, type RegraPlano } from "@/components/plano-pagamento";
import { cn } from "@/lib/cn";
import { criarPessoaRapida } from "@/modules/pessoas/acoes";
import { SeletorFornecedor, type OpcaoFornecedor } from "@/modules/pessoas/componentes/seletor-fornecedor";
import { tabelaDe } from "@/modules/produtos/tipos";
import type { ProdutoCardDados } from "@/modules/produtos/componentes/card";
import { FiltroGruposBotao, useFiltroGuardado } from "@/modules/grupos/componentes/filtro-grupos";
import { filtroValido, passaNoFiltro, type Grupos } from "@/modules/grupos/tipos";
import { buscarCupom, registrarVenda, type CupomValido } from "../acoes";
import { contextoPromo, type UsosPromo } from "@/modules/promocoes/tipos";
import {
  descreverDesconto,
  lerDesconto,
  ROTULO_DESCONTO,
  type DescontoDigitado,
  type TipoDesconto,
  type InfoCliente,
  type InicialVenda,
} from "../tipos";
import { hojeISO } from "@/lib/datas";
import { concluirVendaNaoConcluida, salvarVendaNaoConcluida } from "@/modules/rascunhos/acoes";
import type { ResumoVenda } from "@/modules/rascunhos/tipos";

/** Tudo que está preenchido numa Nova venda (para guardar e continuar depois). */
export interface EstadoNovaVenda {
  v: 1;
  chave: string;
  linhas: Linha[];
  cliente: string | null;
  /** null = hoje (quem continua amanhã registra no dia em que concluir, a não ser que tenha escolhido o dia). */
  dia: string | null;
  novoCliente: string;
  pctBonus: string | null;
  precoColab: boolean;
  modoEntrega: "na_hora" | "retirada" | "entrega";
  entregador: string;
  semPromo: boolean;
  frete: string;
  pagamento: "pago" | "fiado";
  regra: RegraPlano;
  obs: string;
  seq: number;
  modoGeral: "cupom" | "percent";
  codigo: string;
  pctGeral: string;
}

interface Linha {
  chave: number;
  produto_id: string;
  quantidade: string;
  desconto: DescontoDigitado;
}

type Calculo =
  | ({ ok: true; dg: number; custo: number; semEstoque: boolean } & ItemCalculado)
  | { ok: false; erro: "quantidade" | "desconto" };

/** Atalhos de quantidade quando o produto não tem faixas (normalmente vêm das faixas dele: 3 g, 6 g, 12 g…). */
const ATALHOS = ["1", "3,5", "5", "10", "30"];

/** Preço pela tabela + custo EXATO pelos lotes que vão sair (mais antigos primeiro). */
function calcular(l: Linha, p: ProdutoCardDados | undefined, lotes: SaldoDeLote[], especialBps: number | null): Calculo | null {
  if (!p) return null;
  const dg = parseGrams(l.quantidade);
  const desconto = especialBps !== null ? { kind: "none" as const } : lerDesconto(l.desconto);
  if (!dg || !desconto) return { ok: false, erro: !dg ? "quantidade" : "desconto" };
  const c = calcularItem(dg, tabelaDe(p), desconto);
  const semEstoque = dg > p.estoque_dg;
  const custo = semEstoque ? 0 : consumirFifo(lotes, dg).reduce((s, x) => s + x.custoCents, 0);
  if (especialBps !== null) {
    // Preço especial: custo real + margem (o banco confere com os lotes na hora de gravar).
    const t = precoCustoMais(custo, especialBps);
    return { ok: true, dg, ...c, precoListaPorGrama: Math.round((t * DG_POR_GRAMA) / dg), subtotalCents: t, descontoCents: 0, totalCents: t, acrescimoCents: 0, custo, semEstoque };
  }
  return { ok: true, dg, ...c, custo, semEstoque };
}

function Foto({ url, tam = "size-11" }: { url: string | null; tam?: string }) {
  return (
    <div className={cn(tam, "shrink-0 overflow-hidden rounded-lg bg-hover")}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        <div className="flex size-full items-center justify-center text-faint">
          <ImageOff size={16} />
        </div>
      )}
    </div>
  );
}

function LinhaItem({
  l,
  p,
  c,
  rateio,
  mudar,
  remover,
  especialBps,
}: {
  l: Linha;
  p: ProdutoCardDados;
  c: Calculo | null;
  rateio: number;
  especialBps: number | null;
  mudar: (l: Linha) => void;
  remover: () => void;
}) {
  const faixas = ordenarFaixas(tabelaDe(p));
  const atalhos = faixas.length ? faixas.map((f) => String(dgToGrams(f.minDg)).replace(".", ",")) : ATALHOS;
  const fat = c?.ok ? c.totalCents - rateio : 0;
  const lucro = c?.ok ? fat - c.custo : 0;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-card p-3">
      <div className="flex items-start gap-3">
        <Foto url={p.foto_url} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{p.nome}</div>
          <div className="text-xs text-muted">
            Em estoque: {formatGrams(p.estoque_dg)} · {faixas.map((f) => `${rotuloFaixa(f.minDg)} ${formatBRL(f.precoCents)}`).join(" · ")}
          </div>
        </div>
        <button type="button" onClick={remover} aria-label="Tirar da venda" className="p-1 text-faint hover:text-red-400">
          <X size={18} />
        </button>
      </div>

      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <Campo rotulo="Quantidade (g)">
          <Input
            inputMode="decimal"
            value={l.quantidade}
            onChange={(e) => mudar({ ...l, quantidade: e.target.value })}
            className={cn(c?.ok && c.semEstoque && "border-red-500")}
          />
        </Campo>
        <div className="flex flex-wrap justify-end gap-1 pb-0.5">
          {atalhos.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => mudar({ ...l, quantidade: a })}
              className="rounded-md border border-line px-2 py-2 text-xs text-muted hover:bg-hover"
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      {especialBps !== null ? (
        <p className="rounded-lg bg-teal-500/10 px-3 py-2 text-xs text-teal-200">
          Preço de colaborador: custo real + {formatBps(especialBps)} (sem tabela e sem desconto).
        </p>
      ) : (
      <div className="grid grid-cols-2 gap-2">
        <Campo rotulo="Desconto">
          <select
            value={l.desconto.tipo}
            onChange={(e) => mudar({ ...l, desconto: { tipo: e.target.value as TipoDesconto, valor: "" } })}
            className="w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm outline-none focus:border-accent"
          >
            {(Object.keys(ROTULO_DESCONTO) as TipoDesconto[]).map((t) => (
              <option key={t} value={t}>
                {ROTULO_DESCONTO[t]}
              </option>
            ))}
          </select>
        </Campo>
        {l.desconto.tipo !== "none" && (
          <Campo rotulo={l.desconto.tipo === "percent" ? "Quantos %" : l.desconto.tipo === "fixed" ? "Quanto (R$)" : "Preço por grama (R$) · mais ou menos que a tabela"}>
            <Input
              inputMode="decimal"
              value={l.desconto.valor}
              onChange={(e) => mudar({ ...l, desconto: { ...l.desconto, valor: e.target.value } })}
            />
          </Campo>
        )}
      </div>
      )}

      {c?.ok && (
        <div className="space-y-1.5 rounded-lg bg-bg/60 px-3 py-2 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>
              {especialBps !== null ? "Custo + margem" : <>Faixa <b className="text-fg">{rotuloFaixa(c.faixaMinDg)}</b></>} ·{" "}
              {formatBRL(c.precoListaPorGrama)}/g ·{" "}
              {formatBRL(c.subtotalCents - c.acrescimoCents)}
            </span>
            {c.descontoCents > 0 && <span className="text-orange-300">−{formatBRL(c.descontoCents)}</span>}
            {c.acrescimoCents > 0 && <span className="text-sky-300">+{formatBRL(c.acrescimoCents)}</span>}
          </div>
          {l.desconto.tipo === "perGram" && c.descontoCents + c.acrescimoCents > 0 && (
            <div className={cn("text-xs", c.acrescimoCents > 0 ? "text-sky-300" : "text-orange-300")}>
              Preço combinado {formatBRL(Math.round((c.totalCents * DG_POR_GRAMA) / c.dg))}/g:{" "}
              {formatBRL(c.acrescimoCents > 0 ? c.acrescimoCents : c.descontoCents)} {c.acrescimoCents > 0 ? "acima" : "abaixo"} da tabela
            </div>
          )}
          {rateio > 0 && (
            <div className="flex justify-between text-xs text-orange-300">
              <span>Parte do desconto geral</span>
              <span>−{formatBRL(rateio)}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 border-t border-line/60 pt-1.5">
            <div>
              <div className="text-xs text-faint">Faturamento</div>
              <div className="font-semibold tabular-nums">{formatBRL(fat)}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-faint">Lucro</div>
              <div className={cn("font-semibold tabular-nums", lucro < 0 ? "text-red-400" : "text-emerald-400")}>
                {formatLucro(lucro)}
                {fat > 0 && <span className="ml-1 text-xs font-normal text-faint">{formatBps(Math.round((lucro * 10000) / fat))}</span>}
              </div>
            </div>
          </div>
        </div>
      )}
      {c?.ok && c.semEstoque && <p className="text-xs text-red-400">Só tem {formatGrams(p.estoque_dg)} em estoque.</p>}
      {c?.ok && !c.semEstoque && c.dg > 0 && c.custo === 0 && especialBps === null && (
        <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs text-amber-100">
          ⚠ O estoque desse produto entrou com <b>valor pago R$ 0</b>, por isso o lucro aparece como 100%. A venda pode seguir; corrija o
          valor pago em{" "}
          <a href={`/produtos/${p.id}`} className="font-semibold underline">
            {p.nome} › Entradas › Corrigir
          </a>{" "}
          e escolha se as vendas já feitas recebem o custo certo.
        </p>
      )}
      {c && !c.ok && l.quantidade && (
        <p className="text-xs text-red-400">{c.erro === "quantidade" ? "Quantidade inválida (ex.: 3,5)" : "Desconto inválido"}</p>
      )}
    </div>
  );
}

/** Desconto da venda toda: Cupom (código → %) ou % direto. */
function DescontoGeral({
  modo,
  setModo,
  codigo,
  setCodigo,
  pct,
  setPct,
  cupom,
  erroCupom,
}: {
  modo: "cupom" | "percent";
  setModo: (m: "cupom" | "percent") => void;
  codigo: string;
  setCodigo: (v: string) => void;
  pct: string;
  setPct: (v: string) => void;
  cupom: CupomValido | null;
  erroCupom: string | null;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted">Desconto na venda toda</span>
        <div className="flex rounded-md border border-line bg-bg p-0.5 text-xs">
          {(["cupom", "percent"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModo(m)}
              className={cn("rounded px-2.5 py-1", modo === m ? "bg-hover font-semibold text-fg" : "text-muted")}
            >
              {m === "cupom" ? "Cupom" : "%"}
            </button>
          ))}
        </div>
      </div>
      {modo === "cupom" ? (
        <div className="relative">
          <Ticket size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <Input
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/\s/g, ""))}
            placeholder="CÓDIGO DO CUPOM"
            className={cn("pl-9 uppercase tracking-wider", cupom && "border-emerald-500", erroCupom && codigo && "border-red-500")}
          />
          {cupom && <Check size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-400" />}
        </div>
      ) : (
        <div className="relative">
          <Input inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} placeholder="0" className="pr-8" />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-faint">%</span>
        </div>
      )}
      {modo === "cupom" && cupom && (
        <p className="text-xs text-emerald-400">
          {cupom.codigo}: {formatBps(cupom.bps)} de desconto{cupom.restam !== null ? ` · restam ${cupom.restam} uso(s)` : ""}
        </p>
      )}
      {modo === "cupom" && erroCupom && codigo && <p className="text-xs text-red-400">{erroCupom}</p>}
    </div>
  );
}

/** Avisos do cliente escolhido: bônus de indicação pronto para aplicar, brinde do mês e entrega. */
function InfoDoCliente({ info, aplicado, aplicar }: { info: InfoCliente; aplicado: boolean; aplicar: () => void }) {
  const esta = info.comprasNoMes + 1;
  const linhas: React.ReactNode[] = [];
  if (info.bonusBps > 0)
    linhas.push(
      <div key="b" className="flex items-center gap-2 rounded-lg bg-violet-500/10 px-3 py-2 text-xs text-violet-200">
        <Trophy size={14} className="shrink-0" />
        <span className="flex-1">
          Bônus de indicação: <b>{formatBps(info.bonusBps)}</b>
          <span className="block text-xs text-violet-200/70">{info.bonusTexto}</span>
        </span>
        <button
          type="button"
          onClick={aplicar}
          disabled={aplicado}
          className="shrink-0 rounded-md bg-violet-400 px-2.5 py-1 font-semibold text-black disabled:opacity-50"
        >
          {aplicado ? "Aplicado" : "Aplicar"}
        </button>
      </div>,
    );
  if (info.brindeGanho && !info.brindeEntregue)
    linhas.push(
      <div key="g" className="flex items-center gap-2 rounded-lg bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
        <Gift size={14} /> Tem brinde do mês para receber (ainda não entregue).
      </div>,
    );
  else if (info.brindeAlvo > 0 && esta === info.brindeAlvo && !info.brindeEntregue)
    linhas.push(
      <div key="g" className="flex items-center gap-2 rounded-lg bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-200">
        <Gift size={14} /> Esta é a {esta}ª compra do mês: ganha brinde! 🎁
      </div>,
    );
  else if (info.brindeAlvo > 0 && esta < info.brindeAlvo)
    linhas.push(
      <p key="g" className="text-xs text-muted">
        {esta}ª compra do mês · brinde na {info.brindeAlvo}ª
      </p>,
    );
  if (info.horarios.length)
    linhas.push(
      <p key="h" className="flex items-start gap-1 text-xs text-muted">
        <Clock size={12} className="mt-0.5 shrink-0" /> Entrega: {info.horarios.join(" · ")}
      </p>,
    );
  return linhas.length ? <div className="space-y-1.5">{linhas}</div> : null;
}

const GRUPOS_VAZIO: Grupos = { categorias: [], listas: [] };

type PropsNovaVenda = Parameters<typeof FormNovaVenda>[0];

/**
 * Depois de registrar, o formulário recomeça do zero com uma chave anti-duplicação NOVA. O Next guarda a tela
 * visitada (voltar/avançar) com o estado dentro; sem isso, a próxima venda saía com a chave da anterior e o
 * banco devolvia a venda antiga em vez de criar a nova.
 */
export function NovaVenda(props: PropsNovaVenda) {
  const [n, setN] = useState(0);
  return (
    <FormNovaVenda
      key={n}
      {...props}
      inicial={n ? null : props.inicial}
      rascunho={n ? null : props.rascunho}
      clienteInicial={n ? null : props.clienteInicial}
      aoConcluir={() => setN((x) => x + 1)}
    />
  );
}

function FormNovaVenda({
  produtos,
  clientes,
  lotes,
  infoClientes = {},
  clienteInicial = null,
  entregadores = [],
  promocoes = [],
  usosPromo = {},
  inicial = null,
  rascunho = null,
  grupos = GRUPOS_VAZIO,
  aoConcluir,
}: {
  produtos: ProdutoCardDados[];
  clientes: OpcaoFornecedor[];
  lotes: Record<string, SaldoDeLote[]>;
  infoClientes?: Record<string, InfoCliente>;
  clienteInicial?: string | null;
  entregadores?: (OpcaoFornecedor & { eu?: boolean })[];
  /** Promoções ativas (o servidor recalcula ao registrar). */
  promocoes?: Promocao[];
  usosPromo?: UsosPromo;
  /** Corrigir venda: formulário já preenchido com a venda antiga. */
  inicial?: InicialVenda | null;
  /** Continuar uma venda que ficou pela metade. */
  rascunho?: { id: string; dados: Partial<EstadoNovaVenda> | null } | null;
  /** Categorias e listas, para escolher quais produtos ver. */
  grupos?: Grupos;
  /** Venda registrada: recomeça o formulário (chave nova). */
  aoConcluir?: () => void;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  // Venda pela metade que está sendo continuada (correção de venda não vira rascunho).
  const r0 = !inicial && rascunho?.dados?.v === 1 ? rascunho.dados : null;
  const [rid, setRid] = useState(() => (inicial ? null : (rascunho?.id ?? crypto.randomUUID())));
  // Uma chave por venda: se o envio repetir (toque duplo, internet caindo), o banco devolve a mesma venda.
  const [chave] = useState(() => r0?.chave ?? crypto.randomUUID());
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    r0?.linhas
      ? r0.linhas.filter((l) => produtos.some((p) => p.id === l.produto_id))
      : (inicial?.itens ?? []).map((it, k) => ({ chave: k + 1, ...it })),
  );
  const [cliente, setCliente] = useState<string | null>(inicial ? inicial.cliente_id : r0 ? (r0.cliente ?? null) : clienteInicial);
  const [dia, setDia] = useState(() => inicial?.dia ?? r0?.dia ?? hojeISO());
  /** Nome digitado em "+ Novo cliente…" sem clicar em Criar: cadastra ao registrar. */
  const [novoCliente, setNovoCliente] = useState(r0?.novoCliente ?? "");
  /** % aplicado pelo bônus de indicação (para guardar o motivo, se não mudar). */
  const [pctBonus, setPctBonus] = useState<string | null>(r0?.pctBonus ?? null);
  const [precoColab, setPrecoColab] = useState(inicial ? inicial.colaborador : (r0?.precoColab ?? true));
  const [modoEntrega, setModoEntrega] = useState<"na_hora" | "retirada" | "entrega">(inicial?.entrega?.modo ?? r0?.modoEntrega ?? "na_hora");
  const [entregador, setEntregador] = useState(inicial?.entrega?.entregador_id ?? r0?.entregador ?? "");
  const [semPromo, setSemPromo] = useState(r0?.semPromo ?? false);
  const [frete, setFrete] = useState(inicial?.entrega?.frete ?? r0?.frete ?? "");
  const [pagamento, setPagamento] = useState<"pago" | "fiado">(inicial?.pagamento ?? r0?.pagamento ?? "pago");
  const [regra, setRegra] = useState<RegraPlano>(r0?.regra ?? REGRA_INICIAL);
  const [obs, setObs] = useState(inicial?.obs ?? r0?.obs ?? "");
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [seq, setSeq] = useState(r0?.seq ?? (inicial?.itens.length ?? 0) + 1);
  const [modoGeral, setModoGeral] = useState<"cupom" | "percent">(inicial?.geral?.modo ?? r0?.modoGeral ?? "cupom");
  const [codigo, setCodigo] = useState(inicial?.geral?.modo === "cupom" ? inicial.geral.codigo : (r0?.codigo ?? ""));
  const [pctGeral, setPctGeral] = useState(inicial?.geral?.modo === "percent" ? inicial.geral.valor : (r0?.pctGeral ?? ""));
  const [guardado, setGuardado] = useState<"" | "guardando" | "guardado" | "falhou">(r0 ? "guardado" : "");
  const [cupomAchado, setCupomAchado] = useState<{ codigo: string; r: CupomValido | { erro: string } } | null>(null);

  // Confere o cupom enquanto digita (com pequena espera).
  useEffect(() => {
    if (modoGeral !== "cupom" || codigo.length < 2) return;
    const t = setTimeout(async () => setCupomAchado({ codigo, r: await buscarCupom(codigo) }), 400);
    return () => clearTimeout(t);
  }, [codigo, modoGeral]);
  const resposta = cupomAchado && cupomAchado.codigo === codigo ? cupomAchado.r : null;
  const cupom = modoGeral === "cupom" && resposta && !("erro" in resposta) ? resposta : null;
  const erroCupom = modoGeral === "cupom" && resposta && "erro" in resposta ? resposta.erro : null;

  const porId = useMemo(() => new Map(produtos.map((p) => [p.id, p])), [produtos]);
  const [filtroBruto, setFiltro] = useFiltroGuardado("ct_filtro_venda");
  const filtro = useMemo(() => filtroValido(filtroBruto, grupos), [filtroBruto, grupos]);
  const disponiveis = useMemo(
    () =>
      produtos
        .filter((p) => p.estoque_dg > 0 && !linhas.some((l) => l.produto_id === p.id))
        .filter((p) => passaNoFiltro(p, filtro, grupos))
        .filter((p) => !busca || p.nome.toLocaleLowerCase("pt-BR").includes(busca.toLocaleLowerCase("pt-BR"))),
    [produtos, linhas, busca, filtro, grupos],
  );

  const info = cliente ? infoClientes[cliente] : undefined;
  const especialBps = info?.colaboradorBps != null && precoColab ? info.colaboradorBps : null;
  const calc = linhas.map((l) => calcular(l, porId.get(l.produto_id), lotes[l.produto_id] ?? [], especialBps));
  const okCalc = calc.map((c) => (c?.ok ? c : null));
  const freteBruto = modoEntrega === "entrega" ? (parseBRL(frete) ?? 0) : 0;
  // Promoções automáticas (prévia; o servidor recalcula ao registrar). Preço especial não leva.
  const promo =
    especialBps === null && !semPromo && promocoes.length
      ? avaliarPromocoes(
          promocoes,
          okCalc.flatMap((c, i) =>
            c
              ? [
                  {
                    chave: String(i),
                    produtoId: linhas[i]!.produto_id,
                    categoria: porId.get(linhas[i]!.produto_id)?.categoria ?? null,
                    dg: c.dg,
                    totalCents: c.totalCents,
                    descontoManual: (lerDesconto(linhas[i]!.desconto)?.kind ?? "none") !== "none",
                  },
                ]
              : [],
          ),
          contextoPromo(info?.promo ?? null, usosPromo, freteBruto),
        )
      : null;
  const promoItem = (i: number) => promo?.porItem[String(i)] ?? 0;
  const somaItens = okCalc.reduce((s, c, i) => s + (c ? c.totalCents - promoItem(i) : 0), 0);

  const pctNum = Number(pctGeral.replace(",", "."));
  const bpsGeral =
    especialBps !== null
      ? 0
      : modoGeral === "cupom"
        ? (cupom?.bps ?? 0)
        : Number.isFinite(pctNum) && pctNum > 0 && pctNum <= 100
          ? Math.round(pctNum * 100)
          : 0;
  const freteCents = promo?.freteGratis ? 0 : freteBruto;
  const freteInvalido = modoEntrega === "entrega" && frete.trim() !== "" && parseBRL(frete) === null;
  const geralCents = descontoGeral(somaItens, bpsGeral);
  const rateios = ratear(okCalc.map((c, i) => (c ? c.totalCents - promoItem(i) : 0)), geralCents);

  const subtotal = okCalc.reduce((s, c) => s + (c?.subtotalCents ?? 0), 0);
  const total = somaItens - geralCents;
  const custo = okCalc.reduce((s, c) => s + (c?.custo ?? 0), 0);
  const gramas = okCalc.reduce((s, c) => s + (c?.dg ?? 0), 0);
  const lucro = total - custo;
  const tudoOk =
    linhas.length > 0 &&
    okCalc.every((c) => c && !c.semEstoque) &&
    !freteInvalido &&
    (especialBps !== null || (!(modoGeral === "cupom" && codigo && !cupom) && !(modoGeral === "percent" && pctGeral && bpsGeral === 0)));

  // Linhas de desconto com o motivo: "15% em lennyrivis  −R$ 408,00"
  const linhasDesconto = linhas.flatMap((l, i) => {
    const c = okCalc[i];
    const p = porId.get(l.produto_id);
    if (!c || !p || c.descontoCents <= 0) return [];
    const d = lerDesconto(l.desconto);
    const como =
      d?.kind === "percent"
        ? descreverDesconto("percent", d.bps)
        : d?.kind === "perGram"
          ? `preço ${descreverDesconto("perGram", d.centsPerGram)}`
          : "desconto";
    return [{ chave: `i${l.chave}`, valor: c.descontoCents, motivo: `${como} em ${p.nome}` }];
  });
  for (const a of promo?.aplicadas ?? [])
    linhasDesconto.push({
      chave: `p${a.id}`,
      valor: a.descontoCents + (a.freteGratis ? freteBruto : 0),
      motivo: `🏷️ ${a.nome}${a.freteGratis ? " (frete grátis)" : ""}`,
    });
  if (geralCents > 0)
    linhasDesconto.push({
      chave: "geral",
      valor: geralCents,
      motivo:
        modoGeral === "cupom" && cupom
          ? `cupom ${cupom.codigo} (${formatBps(cupom.bps)})`
          : `${formatBps(bpsGeral)} na venda toda${pctBonus !== null && pctGeral === pctBonus ? " (bônus de indicação)" : ""}`,
    });

  // Guarda a venda enquanto preenche: se sair, trancar ou cair a internet, ela fica em "Não concluídas".
  const estado: EstadoNovaVenda = {
    v: 1,
    chave,
    linhas,
    cliente,
    dia: dia === hojeISO() ? null : dia,
    novoCliente,
    pctBonus,
    precoColab,
    modoEntrega,
    entregador,
    semPromo,
    frete,
    pagamento,
    regra,
    obs,
    seq,
    modoGeral,
    codigo,
    pctGeral,
  };
  const nomeCliente = cliente ? (clientes.find((c) => c.id === cliente)?.nome ?? null) : novoCliente.trim() || null;
  const resumo: ResumoVenda = {
    cliente: nomeCliente,
    itens: linhas.length,
    total_cents: total + freteCents,
    produtos: linhas.map((l) => porId.get(l.produto_id)?.nome ?? "").filter(Boolean).slice(0, 6),
  };
  const foto = JSON.stringify([estado, resumo]);
  const temAlgo = linhas.length > 0 || Boolean(cliente) || novoCliente.trim() !== "" || obs.trim() !== "";
  const concluida = useRef(false);
  useEffect(() => {
    if (!rid || concluida.current || (!temAlgo && !rascunho)) return;
    const t = setTimeout(async () => {
      setGuardado("guardando");
      const [e, r] = JSON.parse(foto) as [EstadoNovaVenda, ResumoVenda];
      const ok = await salvarVendaNaoConcluida(rid, e, r.cliente ? `Venda para ${r.cliente}` : "Venda sem cliente", r).catch(() => false);
      if (concluida.current) return;
      // O rascunho antigo já virou venda: começa outro (o efeito roda de novo com o id novo).
      if (ok === "concluida") return setRid(crypto.randomUUID());
      setGuardado(ok ? "guardado" : "falhou");
    }, 800);
    return () => clearTimeout(t);
  }, [foto, rid, temAlgo, rascunho]);

  function adicionar(id: string) {
    setLinhas((ls) => [...ls, { chave: seq, produto_id: id, quantidade: "", desconto: { tipo: "none", valor: "" } }]);
    setSeq((s) => s + 1);
    setBusca("");
  }

  function registrar() {
    setErro(null);
    iniciar(async () => {
      let clienteId = cliente;
      if (!clienteId && novoCliente.trim()) {
        const np = await criarPessoaRapida(novoCliente, "cliente");
        if ("erro" in np) return setErro(np.erro);
        clienteId = np.id;
      }
      const r = await registrarVenda({
        chave,
        corrige: inicial?.venda.id ?? null,
        semPromocoes: semPromo,
        cliente_id: clienteId,
        // corrigindo e sem mudar o dia: mantém a data/hora exata da venda antiga
        data: inicial && dia === inicial.dia ? null : dia,
        pagamento,
        vencimento: regra.data || null,
        plano: pagamento === "fiado" ? regraParaEnvio(regra) : null,
        entrada: pagamento === "fiado" && !inicial ? entradaParaEnvio(regra) : null,
        observacoes: obs,
        itens: linhas.map((l) => ({ produto_id: l.produto_id, quantidade: l.quantidade, desconto: l.desconto })),
        tipo: especialBps !== null ? "colaborador" : "normal",
        entrega:
          modoEntrega === "na_hora" ? null : { modo: modoEntrega, entregador_id: modoEntrega === "entrega" ? entregador || null : null, frete },
        motivoDesconto: modoGeral === "percent" && pctBonus !== null && pctGeral === pctBonus ? "bônus de indicação" : null,
        geral:
          modoGeral === "cupom" && codigo
            ? { modo: "cupom", codigo }
            : modoGeral === "percent" && pctGeral
              ? { modo: "percent", valor: pctGeral }
              : { modo: "none" },
      });
      if ("erro" in r) return setErro(r.erro);
      if (r.repetida) {
        // Não deveria mais acontecer (chave nova a cada venda), mas se acontecer, fica claro e nada some calado.
        toast.warning(`Essa venda já estava registrada (#${r.repetida}). Abrindo ela; para uma venda nova, comece de novo.`);
        router.push(`/vendas/${r.id}`);
        aoConcluir?.();
        return;
      }
      if (rid) {
        concluida.current = true;
        await concluirVendaNaoConcluida(rid).catch(() => {});
      }
      toast.success(
        inicial ? `Venda #${inicial.venda.numero} corrigida: ${formatBRL(total + freteCents)}` : `Venda registrada: ${formatBRL(total + freteCents)}`,
      );
      router.push(`/vendas/${r.id}`);
      aoConcluir?.();
    });
  }

  return (
    <div data-sem-rascunho className="grid gap-4 pb-48 lg:grid-cols-[minmax(0,1fr)_360px] lg:pb-0">
      <div className="min-w-0 space-y-3">
        {rid && guardado && (
          <p className={cn("text-xs", guardado === "falhou" ? "text-amber-300/80" : "text-faint")}>
            {guardado === "guardando"
              ? "Guardando…"
              : guardado === "guardado"
                ? "Guardada em “Não concluídas” enquanto você preenche: se sair agora, dá para continuar depois."
                : "O rascunho não foi guardado agora (a venda funciona normal). Tento de novo na próxima mudança."}
          </p>
        )}
        {inicial && (
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            Corrigindo a venda #{inicial.venda.numero}. Ao salvar, a antiga é cancelada (as gramas voltam ao estoque), esta entra no lugar
            com a mesma data, e o que já foi pago no fiado passa para ela. Dá para desfazer depois.
            {inicial.tevePromocao && (
              <span className="mt-1 block text-xs text-amber-200/80">
                Essa venda teve promoção automática: o desconto da promoção é recalculado ao salvar.
              </span>
            )}
          </div>
        )}
        {linhas.map((l, i) => {
          const p = porId.get(l.produto_id);
          if (!p) return null;
          return (
            <LinhaItem
              key={l.chave}
              l={l}
              p={p}
              c={calc[i] ?? null}
              rateio={rateios[i] ?? 0}
              especialBps={especialBps}
              mudar={(n) => setLinhas((ls) => ls.map((x) => (x.chave === l.chave ? n : x)))}
              remover={() => setLinhas((ls) => ls.filter((x) => x.chave !== l.chave))}
            />
          );
        })}

        <section className="rounded-xl border border-dashed border-line p-3">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium">
            <Plus size={16} className="text-accent" /> Adicionar produto
          </div>
          {produtos.some((p) => p.estoque_dg > 0) ? (
            <>
              <div className="mb-2 flex gap-2">
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar…"
                  className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-accent"
                />
                {(grupos.listas.length > 0 || grupos.categorias.length > 0) && <FiltroGruposBotao grupos={grupos} valor={filtro} mudar={setFiltro} />}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {disponiveis.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => adicionar(p.id)}
                    className="flex items-center gap-2 rounded-lg border border-line bg-card p-2 text-left hover:border-accent/50"
                  >
                    <Foto url={p.foto_url} tam="size-9" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{p.nome}</div>
                      <div className="text-xs text-muted">
                        {formatGrams(p.estoque_dg)} · {formatBRL(p.preco_cents_por_grama)}/g
                      </div>
                    </div>
                  </button>
                ))}
                {disponiveis.length === 0 && (
                  <p className="text-xs text-muted">{filtro.length || busca ? "Nada com esse filtro." : "Nenhum outro produto com estoque."}</p>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-muted">Nenhum produto com estoque. Dê entrada em Produtos primeiro.</p>
          )}
        </section>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-6 lg:self-start">
        <section className="space-y-3 rounded-xl border border-line bg-card p-4">
          <Campo rotulo="Pessoa">
            <SeletorFornecedor tipoNovo="cliente" fornecedores={clientes} valor={cliente} aoMudar={setCliente} aoDigitar={setNovoCliente} />
          </Campo>
          {cliente && infoClientes[cliente] && (
            <InfoDoCliente
              info={infoClientes[cliente]}
              aplicado={modoGeral === "percent" && pctBonus !== null && pctGeral === pctBonus}
              aplicar={() => {
                const v = (infoClientes[cliente]!.bonusBps / 100).toLocaleString("pt-BR");
                setModoGeral("percent");
                setPctGeral(v);
                setPctBonus(v);
              }}
            />
          )}
          {info?.colaboradorBps != null && (
            <label className="flex items-center gap-2 rounded-lg bg-teal-500/10 px-3 py-2 text-xs text-teal-200">
              <input type="checkbox" checked={precoColab} onChange={(e) => setPrecoColab(e.target.checked)} />
              Preço de colaborador: custo + {formatBps(info.colaboradorBps)}
            </label>
          )}
          {especialBps === null && (
          <DescontoGeral
            modo={modoGeral}
            setModo={setModoGeral}
            codigo={codigo}
            setCodigo={setCodigo}
            pct={pctGeral}
            setPct={setPctGeral}
            cupom={cupom}
            erroCupom={erroCupom}
          />
          )}
          <div className="space-y-2">
            <span className="text-xs font-medium text-muted">Como o cliente recebe</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-bg p-1 text-sm">
              {(
                [
                  ["na_hora", "Na hora"],
                  ["retirada", "Retirada"],
                  ["entrega", "Entrega"],
                ] as const
              ).map(([v, r]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setModoEntrega(v)}
                  className={cn("rounded-md py-2", modoEntrega === v ? "bg-hover font-medium text-fg" : "text-muted")}
                >
                  {r}
                </button>
              ))}
            </div>
            {modoEntrega === "retirada" && (
              <p className="text-xs text-muted">Em mãos, no seu local: sem frete. Vou te avisar de 10 em 10 minutos até você marcar que retirou (ou descartar o aviso).</p>
            )}
            {modoEntrega === "entrega" && (
              <div className="grid grid-cols-[1fr_110px] gap-2">
                <Campo rotulo="Quem entrega">
                  <select
                    value={entregador}
                    onChange={(e) => setEntregador(e.target.value)}
                    className="w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm outline-none focus:border-accent"
                  >
                    <option value="">Escolher depois</option>
                    {entregadores.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nome}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo rotulo="Frete (R$)">
                  <Input inputMode="decimal" value={frete} onChange={(e) => setFrete(e.target.value)} placeholder="0,00" className={cn(freteInvalido && "border-red-500")} />
                </Campo>
                {entregadores.some((x) => x.eu && x.id === entregador) && (
                  <p className="col-span-2 text-xs text-emerald-300">Você mesmo entrega: o frete fica todo com você.</p>
                )}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-bg p-1 text-sm">
            {(["pago", "fiado"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setPagamento(v)}
                className={cn(
                  "rounded-md py-2",
                  pagamento === v ? (v === "fiado" ? "bg-orange-500/20 font-medium text-orange-200" : "bg-hover font-medium text-fg") : "text-muted",
                )}
              >
                {v === "pago" ? "Recebi agora" : "Fiado"}
              </button>
            ))}
          </div>
          {pagamento === "fiado" && <PlanoPagamento regra={regra} mudar={setRegra} total={total + freteCents} comEntrada={!inicial} />}
          <Campo rotulo="Quando foi a venda">
            <Input type="date" value={dia} max={hojeISO()} onChange={(e) => setDia(e.target.value)} />
          </Campo>
          {dia !== hojeISO() && !inicial && (
            <p className="-mt-1 text-xs text-muted">Venda registrada com atraso: entra no dia {dia.split("-").reverse().join("/")}.</p>
          )}
          <Campo rotulo="Observações">
            <Textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} />
          </Campo>
        </section>

        {/* Resumo: fixo no rodapé no celular, lateral no PC */}
        <section className="fixed inset-x-0 bottom-[62px] z-10 max-h-[45vh] overflow-y-auto border-t border-line bg-panel/95 p-3 backdrop-blur lg:static lg:max-h-none lg:rounded-xl lg:border lg:bg-card lg:p-4">
          <div className="mx-auto max-w-3xl space-y-2">
            <dl className="space-y-1 text-sm">
              {linhasDesconto.length > 0 && (
                <div className="flex justify-between text-xs">
                  <dt className="text-faint">Subtotal</dt>
                  <dd className="tabular-nums text-muted">{formatBRL(subtotal)}</dd>
                </div>
              )}
              {linhasDesconto.map((d) => (
                <div key={d.chave} className="flex justify-between gap-2 text-xs">
                  <dt className="truncate text-orange-300/90">{d.motivo}</dt>
                  <dd className="shrink-0 tabular-nums text-orange-300">−{formatBRL(d.valor)}</dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between gap-2 border-t border-line/60 pt-1">
                <dt className="text-muted">Produtos ({formatGrams(gramas)})</dt>
                <dd className={cn("font-semibold tabular-nums", freteCents > 0 ? "text-base" : "text-lg")}>{formatBRL(total)}</dd>
              </div>
              {freteCents > 0 && (
                <>
                  <div className="flex justify-between text-sm">
                    <dt className="text-sky-300">+ Frete</dt>
                    <dd className="tabular-nums text-sky-300">{formatBRL(freteCents)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-t border-line/60 pt-1">
                    <dt className="font-medium">Total a receber</dt>
                    <dd className="text-lg font-semibold tabular-nums">{formatBRL(total + freteCents)}</dd>
                  </div>
                </>
              )}
              <div className="flex justify-between text-xs">
                <dt className="text-faint">Lucro</dt>
                <dd className={cn("font-semibold tabular-nums", lucro < 0 ? "text-red-400" : "text-emerald-400")}>
                  {formatLucro(lucro)}
                  {total > 0 && <span className="ml-1 font-normal text-faint">{formatBps(Math.round((lucro * 10000) / total))}</span>}
                </dd>
              </div>
            </dl>
            {promocoes.length > 0 && especialBps === null && (
              <div className="space-y-1 rounded-lg border border-fuchsia-400/20 bg-fuchsia-500/5 px-3 py-2 text-xs">
                <label className="flex items-center gap-2 font-medium text-fuchsia-200">
                  <input type="checkbox" checked={!semPromo} onChange={(e) => setSemPromo(!e.target.checked)} />
                  <BadgePercent size={14} /> Promoções automáticas
                  {promo && promo.aplicadas.length > 0 && <span className="ml-auto text-fuchsia-300">{promo.aplicadas.length} aplicada(s)</span>}
                </label>
                {!semPromo &&
                  promo?.quase.slice(0, 3).map((q) => (
                    <p key={q.id} className="text-xs text-muted">
                      Quase: <span className="text-fg">{q.nome}</span> · {q.motivo}
                    </p>
                  ))}
              </div>
            )}
            <button
              type="button"
              onClick={registrar}
              disabled={!tudoOk || pendente}
              className="w-full rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-black disabled:opacity-50"
            >
              {pendente ? "Registrando…" : inicial ? `Salvar correção da venda #${inicial.venda.numero}` : "Registrar venda"}
            </button>
            {erro && <p className="text-sm text-red-400">{erro}</p>}
          </div>
        </section>
      </aside>
    </div>
  );
}
