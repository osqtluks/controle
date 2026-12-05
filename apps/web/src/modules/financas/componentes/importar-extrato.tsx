"use client";

import { useMemo, useState, useTransition } from "react";
import { FileUp, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { casarPessoa, formatBRL, lerExtratoNubank, type LinhaExtrato } from "@ct/core";
import { ThOrdem, useOrdenacao, type OpcaoOrdem } from "@/components/ui/ordenacao";
import { cn } from "@/lib/cn";
import { formatData, formatDataHora } from "@/lib/datas";
import { desfazerImportacao, importarExtrato, jaImportados } from "../acoes";
import type { ContaAberta, ImportacaoFeita } from "../importar";
import type { Carteira, Categoria } from "../tipos";

interface Linha extends LinhaExtrato {
  repetida: boolean;
  incluir: boolean;
  lancar: boolean;
  pessoa_id: string;
  conta_id: string;
  categoria_id: string;
}

const ORDEM: OpcaoOrdem<Linha & { pessoaNome: string }>[] = [
  { id: "data", rotulo: "Data", valor: (l) => l.data, padrao: "desc" },
  { id: "desc", rotulo: "Descrição", valor: (l) => l.nome ?? l.descricao },
  { id: "valor", rotulo: "Valor", valor: (l) => l.valorCents, padrao: "desc" },
  { id: "pessoa", rotulo: "Pessoa", valor: (l) => l.pessoaNome },
];

const sel = "w-full rounded-md border border-line bg-bg px-2 py-1.5 text-xs outline-none focus:border-accent";

export function ImportarExtrato({
  carteiras,
  categorias,
  pessoas,
  regras,
  contas,
  historico,
}: {
  carteiras: Carteira[];
  categorias: Categoria[];
  pessoas: { id: string; nome: string; apelido: string | null }[];
  regras: { chave: string; pessoa_id: string | null; categoria_id: string | null }[];
  contas: ContaAberta[];
  historico: ImportacaoFeita[];
}) {
  const padrao = carteiras.find((c) => /nu ?bank|nubank|roxinho/i.test(c.nome)) ?? carteiras.find((c) => c.tipo === "banco") ?? carteiras[0];
  const [carteira, setCarteira] = useState(padrao?.id ?? "");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [arquivo, setArquivo] = useState<{ nome: string; formato: string; erros: { linha: number; motivo: string }[] } | null>(null);
  const [lendo, iniciarLeitura] = useTransition();
  const [gravando, iniciarGravacao] = useTransition();

  const nomePessoa = useMemo(() => new Map(pessoas.map((p) => [p.id, p.nome])), [pessoas]);
  const contasDe = (pessoaId: string, entrada: boolean) =>
    contas.filter((c) => c.pessoa_id === pessoaId && c.tipo === (entrada ? "receber" : "pagar"));

  function sugerir(l: LinhaExtrato, ja: Set<string>): Linha {
    const aprendidoPessoa = new Map(regras.filter((r) => r.pessoa_id).map((r) => [r.chave, r.pessoa_id!]));
    const regra = regras.find((r) => r.chave === l.chave);
    const entrada = l.valorCents > 0;
    // só pessoa de Pix/transferência (loja de débito ou cartão não é cliente)
    const podePessoa = l.tipo !== "debito" && l.tipo !== "cartao" && l.tipo !== "outro";
    const pessoa = (podePessoa || regra?.pessoa_id ? casarPessoa(l.chave, pessoas, aprendidoPessoa) : null) ?? "";
    // conta: a mais antiga em aberto dessa pessoa que comporta o valor
    const conta = pessoa ? contasDe(pessoa, entrada).find((c) => c.restante_cents >= Math.abs(l.valorCents)) : undefined;
    const cat = regra?.categoria_id && categorias.some((c) => c.id === regra.categoria_id && c.tipo === (entrada ? "entrada" : "saida")) ? regra.categoria_id : "";
    const repetida = ja.has(l.id);
    return { ...l, repetida, incluir: !repetida, lancar: true, pessoa_id: pessoa, conta_id: conta?.id ?? "", categoria_id: cat };
  }

  function abrir(f: File) {
    iniciarLeitura(async () => {
      try {
        const r = lerExtratoNubank(await f.text());
        const ja = new Set(await jaImportados(r.linhas.map((l) => l.id)));
        setLinhas(r.linhas.map((l) => sugerir(l, ja)));
        setArquivo({ nome: f.name, formato: r.formato === "conta" ? "extrato da conta" : "fatura do cartão", erros: r.erros });
      } catch (e) {
        toast.error((e as Error).message);
      }
    });
  }

  const mudar = (id: string, m: Partial<Linha>) => setLinhas((ls) => ls.map((l) => (l.id === id ? { ...l, ...m } : l)));
  const comNome = useMemo(() => linhas.map((l) => ({ ...l, pessoaNome: nomePessoa.get(l.pessoa_id) ?? "" })), [linhas, nomePessoa]);
  const ord = useOrdenacao(comNome, ORDEM, "data");

  const marcadas = linhas.filter((l) => l.incluir && (l.lancar || l.conta_id));
  const entradas = marcadas.filter((l) => l.valorCents > 0).reduce((s, l) => s + l.valorCents, 0);
  const saidas = marcadas.filter((l) => l.valorCents < 0).reduce((s, l) => s - l.valorCents, 0);
  const abatimentos = marcadas.filter((l) => l.conta_id).length;
  const precisaCarteira = marcadas.some((l) => l.lancar);

  function importar() {
    iniciarGravacao(async () => {
      const r = await importarExtrato(
        carteira || null,
        marcadas.map((l) => ({
          identificador: l.id,
          data: l.data,
          valor_cents: l.valorCents,
          descricao: l.descricao,
          chave: l.chave,
          lancar: l.lancar,
          categoria_id: l.categoria_id || null,
          pessoa_id: l.pessoa_id || null,
          conta_id: l.conta_id || null,
        })),
      );
      if ("erro" in r) return void toast.error(r.erro);
      setLinhas([]);
      setArquivo(null);
      toast.success(`${r.importadas} linha(s) importada(s)${r.repetidas ? ` · ${r.repetidas} já estavam` : ""}.`, {
        duration: 12_000,
        action: {
          label: "Desfazer",
          onClick: () => void desfazerImportacao(r.lote).then((x) => ("erro" in x ? toast.error(x.erro) : toast.success("Importação desfeita."))),
        },
      });
    });
  }

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-xl border border-line bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted">Carteira onde lançar</span>
            <select value={carteira} onChange={(e) => setCarteira(e.target.value)} className={cn(sel, "py-2.5 text-sm")}>
              <option value="">— escolher —</option>
              {carteiras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="flex cursor-pointer items-center justify-center gap-2 self-end rounded-lg border border-dashed border-accent/50 px-4 py-2.5 text-sm text-accent hover:bg-accent/10">
            <FileUp size={16} /> {lendo ? "Lendo…" : arquivo ? `Trocar arquivo (${arquivo.nome})` : "Escolher o CSV do Nubank"}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) abrir(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <details className="text-xs text-muted">
          <summary className="cursor-pointer">Como baixar o CSV no app do Nubank</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <b>Conta:</b> no app, toque em Saldo da conta → ícone de extrato (ou “Pedir extrato”) → escolha o período → formato <b>CSV</b>. Chega por
              e-mail.
            </li>
            <li>
              <b>Cartão:</b> Cartão de crédito → Faturas → escolha a fatura → <b>Exportar fatura</b> (CSV), também por e-mail.
            </li>
            <li>Pode importar o mesmo período de novo: o que já entrou é reconhecido e fica de fora.</li>
          </ul>
        </details>
        {carteiras.length === 0 && <p className="text-xs text-orange-300">Crie uma carteira em Finanças (ex.: “Nubank”) para lançar.</p>}
      </section>

      {arquivo && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span>
              {arquivo.formato} · {linhas.length} linha(s)
              {linhas.some((l) => l.repetida) && <span className="text-muted"> · {linhas.filter((l) => l.repetida).length} já importada(s)</span>}
            </span>
            {arquivo.erros.length > 0 && (
              <span className="text-xs text-orange-300">
                {arquivo.erros.length} linha(s) ilegível(is): {arquivo.erros.slice(0, 5).map((e) => `${e.linha} (${e.motivo})`).join(", ")}
              </span>
            )}
          </div>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-card text-left">
                <tr>
                  <th className="w-8 px-2 py-2">
                    <input
                      type="checkbox"
                      aria-label="Marcar todas"
                      checked={linhas.filter((l) => !l.repetida).every((l) => l.incluir)}
                      onChange={(e) => setLinhas((ls) => ls.map((l) => (l.repetida ? l : { ...l, incluir: e.target.checked })))}
                    />
                  </th>
                  <ThOrdem rotulo="Data" col="data" {...ord} className="px-2 py-2" />
                  <ThOrdem rotulo="Descrição" col="desc" {...ord} className="px-2 py-2" />
                  <ThOrdem rotulo="Valor" col="valor" {...ord} className="px-2 py-2 text-right" />
                  <ThOrdem rotulo="Pessoa" col="pessoa" {...ord} className="px-2 py-2" />
                  <th className="px-2 py-2 text-xs font-medium uppercase tracking-wide text-faint">Abater em conta</th>
                  <th className="px-2 py-2 text-xs font-medium uppercase tracking-wide text-faint">Categoria</th>
                  <th className="px-2 py-2 text-xs font-medium uppercase tracking-wide text-faint">Lançar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {ord.ordenados.map((l) => {
                  const entrada = l.valorCents > 0;
                  const opcoesConta = l.pessoa_id ? contasDe(l.pessoa_id, entrada) : [];
                  return (
                    <tr key={l.id} className={cn(l.repetida && "opacity-40", !l.incluir && !l.repetida && "opacity-60")}>
                      <td className="px-2 py-2">
                        <input type="checkbox" disabled={l.repetida} checked={l.incluir} onChange={(e) => mudar(l.id, { incluir: e.target.checked })} />
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 tabular-nums text-muted">{formatData(l.data)}</td>
                      <td className="max-w-[260px] px-2 py-2">
                        <div className="truncate font-medium" title={l.descricao}>
                          {l.nome ?? l.descricao}
                        </div>
                        <div className="truncate text-[11px] text-faint">{l.repetida ? "já importada" : l.descricao}</div>
                      </td>
                      <td className={cn("whitespace-nowrap px-2 py-2 text-right font-semibold tabular-nums", entrada ? "text-emerald-400" : "text-red-300")}>
                        {entrada ? "+" : "−"}
                        {formatBRL(Math.abs(l.valorCents))}
                      </td>
                      <td className="w-40 px-2 py-2">
                        <select
                          value={l.pessoa_id}
                          onChange={(e) => {
                            const conta = e.target.value ? contasDe(e.target.value, entrada).find((c) => c.restante_cents >= Math.abs(l.valorCents)) : undefined;
                            mudar(l.id, { pessoa_id: e.target.value, conta_id: conta?.id ?? "" });
                          }}
                          className={sel}
                        >
                          <option value="">—</option>
                          {pessoas.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nome}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="w-48 px-2 py-2">
                        <select value={l.conta_id} disabled={!opcoesConta.length} onChange={(e) => mudar(l.id, { conta_id: e.target.value })} className={sel}>
                          <option value="">{opcoesConta.length ? "não abater" : "—"}</option>
                          {opcoesConta.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.descricao} · falta {formatBRL(c.restante_cents)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="w-40 px-2 py-2">
                        <select value={l.categoria_id} onChange={(e) => mudar(l.id, { categoria_id: e.target.value })} className={sel}>
                          <option value="">sem categoria</option>
                          {categorias
                            .filter((c) => c.tipo === (entrada ? "entrada" : "saida"))
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.emoji ? `${c.emoji} ` : ""}
                                {c.nome}
                              </option>
                            ))}
                        </select>
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input type="checkbox" title="Lançar na carteira" checked={l.lancar} onChange={(e) => mudar(l.id, { lancar: e.target.checked })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card p-3 text-sm">
            <span className="text-muted">
              {marcadas.length} linha(s) · <span className="text-emerald-400">+{formatBRL(entradas)}</span> ·{" "}
              <span className="text-red-300">−{formatBRL(saidas)}</span>
              {abatimentos > 0 && <span> · {abatimentos} abatimento(s) em conta</span>}
            </span>
            <button
              type="button"
              onClick={importar}
              disabled={gravando || !marcadas.length || (precisaCarteira && !carteira)}
              className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-black disabled:opacity-50"
            >
              {gravando ? "Importando…" : `Importar ${marcadas.length} linha(s)`}
            </button>
          </div>
          <p className="text-[11px] text-faint">
            Pessoa e categoria que você escolher ficam guardadas: da próxima vez, esse nome do banco já vem preenchido.
          </p>
        </section>
      )}

      {historico.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-muted">Importações anteriores</h2>
          <ul className="divide-y divide-line/60 rounded-xl border border-line bg-card">
            {historico.map((h) => (
              <li key={h.lote} className={cn("flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm", h.desfeita && "opacity-50")}>
                <span>
                  {formatDataHora(h.em)} · {h.linhas} linha(s) · <span className="text-emerald-400">+{formatBRL(h.entradas_cents)}</span> ·{" "}
                  <span className="text-red-300">−{formatBRL(h.saidas_cents)}</span>
                  {h.desfeita && <span className="text-faint"> · desfeita</span>}
                </span>
                {!h.desfeita && <BotaoDesfazer lote={h.lote} />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function BotaoDesfazer({ lote }: { lote: string }) {
  const [pendente, iniciar] = useTransition();
  return (
    <button
      type="button"
      disabled={pendente}
      onClick={() => {
        if (!confirm("Desfazer essa importação?\n\nOs lançamentos e abatimentos dela são estornados (ficam riscados no histórico).")) return;
        iniciar(async () => {
          const r = await desfazerImportacao(lote);
          if ("erro" in r) toast.error(r.erro);
          else toast.success("Importação desfeita.");
        });
      }}
      className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs text-muted hover:text-fg disabled:opacity-50"
    >
      <Undo2 size={13} /> Desfazer
    </button>
  );
}
