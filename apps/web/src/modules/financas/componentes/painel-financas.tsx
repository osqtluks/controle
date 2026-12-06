"use client";

import { useMemo, useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  formatBps,
  formatBRL,
  formatLucro,
  periodoDe,
  resumoFinancas,
  saldoCarteira,
  situacaoOrcamento,
  variacaoBps,
  type Preset,
} from "@ct/core";
import { Erro, Input, Select } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { formatData } from "@/lib/datas";
import { salvarCarteira, salvarCategoria } from "../acoes";
import { paraCore, TIPO_CARTEIRA, type Carteira, type Categoria, type LancamentoLinha } from "../tipos";
import { FormLancamento } from "./form-lancamento";
import { ListaLancamentos } from "./lista-lancamentos";

const PERIODOS: [Preset, string][] = [
  ["hoje", "Hoje"],
  ["7d", "7 dias"],
  ["mes", "Este mês"],
  ["mes_anterior", "Mês passado"],
  ["3m", "3 meses"],
  ["ano", "Este ano"],
];

const centsTexto = (c: number) => (c ? (c / 100).toFixed(2).replace(".", ",") : "");

function EditarCarteira({ c, fechar }: { c?: Carteira; fechar: () => void }) {
  const [nome, setNome] = useState(c?.nome ?? "");
  const [tipo, setTipo] = useState<Carteira["tipo"]>(c?.tipo ?? "banco");
  const [saldo, setSaldo] = useState(c ? (c.saldo_inicial_cents < 0 ? "-" : "") + centsTexto(Math.abs(c.saldo_inicial_cents)) : "");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const salvar = (arquivar?: boolean) =>
    iniciar(async () => {
      const r = await salvarCarteira({ id: c?.id, nome, tipo, saldo_inicial: saldo, arquivada: arquivar ?? c?.arquivada });
      if ("erro" in r) return setErro(r.erro);
      toast.success(arquivar ? "Carteira arquivada (some das escolhas; o histórico fica)." : "Carteira salva.");
      fechar();
    });
  return (
    <div className="space-y-2 rounded-xl border border-accent/40 bg-card p-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome (ex.: Nubank)" autoFocus />
        <Select value={tipo} onChange={(e) => setTipo(e.target.value as Carteira["tipo"])}>
          {Object.entries(TIPO_CARTEIRA).map(([k, v]) => (
            <option key={k} value={k}>
              {v.emoji} {v.rotulo}
            </option>
          ))}
        </Select>
        <Input inputMode="decimal" value={saldo} onChange={(e) => setSaldo(e.target.value)} placeholder="Saldo inicial (ex.: 1200,00)" />
      </div>
      <p className="text-[11px] text-faint">Saldo inicial = quanto tinha antes do primeiro lançamento aqui. Cartão de crédito: use negativo para fatura em aberto (ex.: -350,00).</p>
      <Erro>{erro}</Erro>
      <div className="flex gap-2">
        <button type="button" disabled={pendente} onClick={() => salvar()} className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-black">
          Salvar
        </button>
        <button type="button" onClick={fechar} className="rounded-lg border border-line px-3 py-1.5 text-sm">
          Cancelar
        </button>
        {c && !c.arquivada && (
          <button type="button" disabled={pendente} onClick={() => salvar(true)} className="ml-auto text-xs text-muted hover:text-red-300">
            Arquivar
          </button>
        )}
      </div>
    </div>
  );
}

function Categorias({ categorias }: { categorias: Categoria[] }) {
  const [editando, setEditando] = useState<string | null>(null);
  const [novo, setNovo] = useState<{ nome: string; tipo: "entrada" | "saida"; emoji: string; orcamento: string } | null>(null);
  const [vals, setVals] = useState<{ nome: string; emoji: string; orcamento: string }>({ nome: "", emoji: "", orcamento: "" });
  const [, iniciar] = useTransition();
  const salvar = (d: Parameters<typeof salvarCategoria>[0], fim: () => void) =>
    iniciar(async () => {
      const r = await salvarCategoria(d);
      if ("erro" in r) return void toast.error(r.erro);
      toast.success("Categoria salva.");
      fim();
    });
  return (
    <div className="space-y-2">
      {(["saida", "entrada"] as const).map((t) => (
        <div key={t}>
          <div className="mb-1 text-[11px] uppercase tracking-wide text-faint">{t === "saida" ? "Gastos" : "Entradas"}</div>
          <ul className="space-y-1">
            {categorias
              .filter((c) => c.tipo === t)
              .map((c) =>
                editando === c.id ? (
                  <li key={c.id} className="grid grid-cols-[50px_1fr_110px_auto] gap-1">
                    <Input value={vals.emoji} onChange={(e) => setVals({ ...vals, emoji: e.target.value })} className="px-1 py-1 text-center" />
                    <Input value={vals.nome} onChange={(e) => setVals({ ...vals, nome: e.target.value })} className="py-1" />
                    <Input value={vals.orcamento} inputMode="decimal" placeholder="orçamento/mês" onChange={(e) => setVals({ ...vals, orcamento: e.target.value })} className="py-1" />
                    <button
                      type="button"
                      onClick={() => salvar({ id: c.id, tipo: c.tipo, ...vals, arquivada: c.arquivada }, () => setEditando(null))}
                      className="rounded-md bg-accent px-2 text-xs font-semibold text-black"
                    >
                      OK
                    </button>
                  </li>
                ) : (
                  <li key={c.id} className={cn("flex items-center gap-2 text-sm", c.arquivada && "opacity-40")}>
                    <span className="w-6 text-center">{c.emoji}</span>
                    <span className="flex-1 truncate">{c.nome}</span>
                    {c.orcamento_cents && <span className="text-[11px] text-faint">orçamento {formatBRL(c.orcamento_cents)}/mês</span>}
                    <button
                      type="button"
                      title="Editar"
                      onClick={() => {
                        setEditando(c.id);
                        setVals({ nome: c.nome, emoji: c.emoji ?? "", orcamento: centsTexto(c.orcamento_cents ?? 0) });
                      }}
                      className="p-1 text-muted hover:text-fg"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => salvar({ id: c.id, nome: c.nome, tipo: c.tipo, emoji: c.emoji ?? "", orcamento: centsTexto(c.orcamento_cents ?? 0), arquivada: !c.arquivada }, () => undefined)}
                      className="text-[11px] text-muted hover:text-fg"
                    >
                      {c.arquivada ? "Voltar" : "Arquivar"}
                    </button>
                  </li>
                ),
              )}
          </ul>
        </div>
      ))}
      {novo ? (
        <div className="grid grid-cols-[50px_1fr_90px] gap-1">
          <Input value={novo.emoji} placeholder="🙂" onChange={(e) => setNovo({ ...novo, emoji: e.target.value })} className="px-1 py-1 text-center" />
          <Input value={novo.nome} placeholder="Nome" autoFocus onChange={(e) => setNovo({ ...novo, nome: e.target.value })} className="py-1" />
          <Select value={novo.tipo} onChange={(e) => setNovo({ ...novo, tipo: e.target.value as "entrada" | "saida" })} className="py-1">
            <option value="saida">Gasto</option>
            <option value="entrada">Entrada</option>
          </Select>
          <Input value={novo.orcamento} inputMode="decimal" placeholder="Orçamento por mês (opcional)" onChange={(e) => setNovo({ ...novo, orcamento: e.target.value })} className="col-span-2 py-1" />
          <button type="button" onClick={() => salvar(novo, () => setNovo(null))} className="rounded-md bg-accent text-xs font-semibold text-black">
            Criar
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setNovo({ nome: "", tipo: "saida", emoji: "", orcamento: "" })} className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
          <Plus size={12} /> Nova categoria
        </button>
      )}
    </div>
  );
}

function Var({ a, b, inverso }: { a: number; b: number; inverso?: boolean }) {
  const v = variacaoBps(a, b);
  if (v === null || v === 0) return <span className="text-[11px] text-faint">vs período anterior</span>;
  const bom = inverso ? v < 0 : v > 0;
  return (
    <span className={cn("text-[11px] font-semibold", bom ? "text-emerald-400" : "text-red-400")}>
      {v > 0 ? "▲" : "▼"} {formatBps(Math.abs(v))} <span className="font-normal text-faint">vs anterior</span>
    </span>
  );
}

export function PainelFinancas({
  carteiras,
  categorias,
  lancamentos,
  hoje,
  lucroNegocioMes,
}: {
  carteiras: Carteira[];
  categorias: Categoria[];
  lancamentos: LancamentoLinha[];
  hoje: string;
  /** null = modo pânico (o cartão do negócio some). */
  lucroNegocioMes: number | null;
}) {
  const [preset, setPreset] = useState<Preset>("mes");
  const [editCarteira, setEditCarteira] = useState<Carteira | "nova" | null>(null);
  const [vendoCategorias, setVendoCategorias] = useState(false);
  const core = useMemo(() => lancamentos.map(paraCore), [lancamentos]);
  const per = periodoDe(preset, hoje);
  const r = resumoFinancas(core, per.de, per.ate);
  const ra = resumoFinancas(core, per.antDe, per.antAte);
  const ativas = carteiras.filter((c) => !c.arquivada);
  const saldos = ativas.map((c) => ({ c, saldo: saldoCarteira(c.saldo_inicial_cents, core, c.id) }));
  const total = saldos.reduce((s, x) => s + x.saldo, 0);
  const catPorId = new Map(categorias.map((c) => [c.id, c]));
  const gastos = r.porCategoria.filter((x) => x.tipo === "saida");
  const maxGasto = Math.max(1, ...gastos.map((g) => g.cents));
  const mensal = preset === "mes" || preset === "mes_anterior";
  const retirada = categorias.find((c) => c.nome === "Retirada do negócio" && c.tipo === "entrada");

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-card p-1">
            {PERIODOS.map(([p, rot]) => (
              <button key={p} type="button" onClick={() => setPreset(p)} className={cn("rounded-md px-2.5 py-1.5 text-sm", preset === p ? "bg-hover font-medium" : "text-muted")}>
                {rot}
              </button>
            ))}
          </div>
          <span className="text-xs text-faint">
            {formatData(per.de)} a {formatData(per.ate)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-line bg-card p-3">
            <div className="text-[11px] text-faint">Saldo agora (todas)</div>
            <div className={cn("text-lg font-semibold tabular-nums", total < 0 && "text-red-400")}>{formatBRL(total)}</div>
          </div>
          <div className="rounded-xl border border-line bg-card p-3">
            <div className="text-[11px] text-faint">Entrou</div>
            <div className="text-lg font-semibold tabular-nums text-emerald-300">{formatBRL(r.entradasCents)}</div>
            <Var a={r.entradasCents} b={ra.entradasCents} />
          </div>
          <div className="rounded-xl border border-line bg-card p-3">
            <div className="text-[11px] text-faint">Saiu</div>
            <div className="text-lg font-semibold tabular-nums text-red-300">{formatBRL(r.saidasCents)}</div>
            <Var a={r.saidasCents} b={ra.saidasCents} inverso />
          </div>
          <div className="rounded-xl border border-line bg-card p-3">
            <div className="text-[11px] text-faint">Balanço</div>
            <div className={cn("text-lg font-semibold tabular-nums", r.resultadoCents < 0 ? "text-red-400" : "text-emerald-400")}>{formatLucro(r.resultadoCents)}</div>
            <Var a={r.resultadoCents} b={ra.resultadoCents} />
          </div>
        </div>

        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-muted">Carteiras</h2>
            <button type="button" onClick={() => setEditCarteira("nova")} className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
              <Plus size={12} /> Carteira
            </button>
          </div>
          {editCarteira && <EditarCarteira c={editCarteira === "nova" ? undefined : editCarteira} fechar={() => setEditCarteira(null)} />}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {saldos.map(({ c, saldo }) => (
              <button key={c.id} type="button" onClick={() => setEditCarteira(c)} className="rounded-xl border border-line bg-card p-3 text-left hover:border-accent/40">
                <div className="flex items-center gap-1.5 text-xs text-muted">
                  {TIPO_CARTEIRA[c.tipo].emoji} {c.nome}
                </div>
                <div className={cn("text-base font-semibold tabular-nums", saldo < 0 && "text-red-400")}>{formatBRL(saldo)}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-medium">Gastos por categoria</h2>
            <button type="button" onClick={() => setVendoCategorias((v) => !v)} className="text-xs text-muted hover:text-fg">
              {vendoCategorias ? "Fechar" : "Categorias e orçamentos"}
            </button>
          </div>
          {vendoCategorias ? (
            <Categorias categorias={categorias} />
          ) : gastos.length === 0 ? (
            <p className="text-sm text-muted">Nenhum gasto no período.</p>
          ) : (
            <ul className="space-y-2">
              {gastos.map((g) => {
                const c = g.categoriaId ? catPorId.get(g.categoriaId) : null;
                const orc = mensal ? (c?.orcamento_cents ?? null) : null;
                const sit = situacaoOrcamento(g.cents, orc);
                const base = orc ? Math.max(orc, g.cents) : maxGasto;
                return (
                  <li key={`${g.categoriaId}`}>
                    <div className="flex justify-between gap-2 text-sm">
                      <span className="truncate">
                        {c?.emoji} {c?.nome ?? "Sem categoria"} <span className="text-[11px] text-faint">({g.n})</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {formatBRL(g.cents)}
                        {orc && <span className="text-[11px] text-faint"> / {formatBRL(orc)}</span>}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/5">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          sit === "estourou" ? "bg-red-500" : sit === "atencao" ? "bg-orange-400" : sit === "ok" ? "bg-emerald-500" : "bg-red-400/60",
                        )}
                        style={{ width: `${Math.min(100, (g.cents / base) * 100)}%` }}
                      />
                    </div>
                    {sit === "estourou" && <div className="text-[11px] text-red-300">▲ Passou do orçamento em {formatBRL(g.cents - orc!)}</div>}
                    {sit === "atencao" && <div className="text-[11px] text-orange-300">● Perto do limite</div>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <ListaLancamentos lancamentos={lancamentos} carteiras={carteiras} categorias={categorias} />
      </div>

      <aside className="space-y-3 lg:sticky lg:top-6 lg:self-start">
        <section id="lancar" className="scroll-mt-6 rounded-xl border border-line bg-card p-4">
          <h2 className="mb-3 font-medium">Lançar</h2>
          <FormLancamento carteiras={carteiras} categorias={categorias} hoje={hoje} />
        </section>
        {lucroNegocioMes !== null && (
        <section className="rounded-xl border border-line bg-card p-4 text-sm">
          <div className="text-[11px] text-faint">Lucro do negócio neste mês (vendas)</div>
          <div className={cn("text-lg font-semibold tabular-nums", lucroNegocioMes < 0 ? "text-red-400" : "text-emerald-300")}>{formatLucro(lucroNegocioMes)}</div>
          <p className="mt-1 text-[11px] text-faint">
            O negócio fica separado. Quando tirar dinheiro dele para você, lance uma entrada na categoria {retirada ? `"${retirada.emoji} ${retirada.nome}"` : "de retirada"}.
          </p>
        </section>
        )}
      </aside>
    </div>
  );
}
