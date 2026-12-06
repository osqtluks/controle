"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { ajustarParcelas, gerarParcelas, gerarParcelasPorValor, parseBRL, type Intervalo } from "@ct/core";
import { Botao, Campo, Erro, Input, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { hojeISO } from "@/lib/datas";
import { criarPessoaRapida } from "@/modules/pessoas/acoes";
import { SeletorFornecedor, type OpcaoFornecedor } from "@/modules/pessoas/componentes/seletor-fornecedor";
import { centsParaTexto } from "@/modules/produtos/componentes/campos-preco";
import { criarConta } from "../acoes";
import { SeletorPanico } from "./seletor-panico";

export function FormConta({ pessoas, emPanico = false }: { pessoas: OpcaoFornecedor[]; /** Modo pânico: nasce pessoal e o seletor nem aparece. */ emPanico?: boolean }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const hoje = hojeISO();
  const [tipo, setTipo] = useState<"receber" | "pagar">("receber");
  const [panico, setPanico] = useState(!emPanico);
  const [pessoa, setPessoa] = useState<string | null>(null);
  /** Nome digitado em "+ Novo…" sem clicar em Criar: cadastra ao salvar. */
  const [novoNome, setNovoNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [modo, setModo] = useState<"livre" | "fixas">("livre");
  const [vencimento, setVencimento] = useState("");
  const [n, setN] = useState(2);
  /** Dividir por número de vezes ou por "R$ X por vez" (o nº de parcelas sai sozinho). */
  const [dividir, setDividir] = useState<"vezes" | "valor">("vezes");
  const [porVez, setPorVez] = useState("");
  const [primeiro, setPrimeiro] = useState(hoje);
  const [intervalo, setIntervalo] = useState<Intervalo>("mensal");
  const [ajustes, setAjustes] = useState<Record<number, { valor?: string; vencimento?: string }>>({});
  const [obs, setObs] = useState("");
  /** Quando foi o negócio (conta registrada depois). */
  const [negocio, setNegocio] = useState(hoje);
  const [erro, setErro] = useState<string | null>(null);

  const total = parseBRL(valor);
  const plano = useMemo(() => {
    if (modo !== "fixas" || !total || total <= 0 || !primeiro) return [];
    try {
      if (dividir === "valor") {
        const v = parseBRL(porVez);
        return v && v > 0 ? gerarParcelasPorValor(total, v, primeiro, intervalo) : [];
      }
      return gerarParcelas(total, n, primeiro, intervalo);
    } catch {
      return [];
    }
  }, [modo, total, n, primeiro, intervalo, dividir, porVez]);
  // Mudanças à mão em cada parcela; a última fecha o total sozinha.
  let erroPlano: string | null = null;
  let ajustadas = plano;
  try {
    ajustadas = ajustarParcelas(
      plano,
      plano.map((p) => {
        const a = ajustes[p.numero];
        if (!a) return null;
        return { valorCents: a.valor?.trim() ? (parseBRL(a.valor) ?? -1) : undefined, vencimento: a.vencimento || undefined };
      }),
    );
  } catch (e) {
    erroPlano = (e as Error).message;
  }
  const linhas = ajustadas.map((p, i) => ({
    numero: p.numero,
    valor: i < ajustadas.length - 1 ? (ajustes[p.numero]?.valor ?? centsParaTexto(p.valorCents)) : centsParaTexto(p.valorCents),
    vencimento: p.vencimento,
  }));
  const ajustado = Object.keys(ajustes).length > 0;

  function salvar() {
    setErro(null);
    iniciar(async () => {
      let pessoaId = pessoa;
      if (!pessoaId && novoNome.trim()) {
        const np = await criarPessoaRapida(novoNome, tipo === "receber" ? "cliente" : "fornecedor");
        if ("erro" in np) return setErro(np.erro);
        pessoaId = np.id;
      }
      const r = await criarConta({
        tipo,
        pessoa_id: pessoaId,
        descricao,
        observacoes: obs,
        valor,
        modo,
        vencimento,
        parcelas: n,
        primeiro,
        intervalo,
        data_negocio: negocio === hoje ? "" : negocio,
        panico,
        ajustadas: ajustado || dividir === "valor" ? linhas.map((l) => ({ valor: l.valor, vencimento: l.vencimento })) : undefined,
      });
      if ("erro" in r) return setErro(r.erro);
      toast.success("Conta criada.");
      router.push(`/contas/${r.id}`);
    });
  }

  const botaoTipo = (t: "receber" | "pagar") =>
    cn(
      "rounded-md py-2.5 text-sm",
      tipo === t ? (t === "receber" ? "bg-emerald-500/15 font-semibold text-emerald-300" : "bg-sky-500/15 font-semibold text-sky-300") : "text-muted",
    );

  return (
    <div data-rascunho="conta-nova" className="space-y-4">
      <section className="space-y-3 rounded-xl border border-line bg-card p-4">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-bg p-1">
          <button type="button" onClick={() => { setTipo("receber"); setNovoNome(""); }} className={botaoTipo("receber")}>
            Me devem (a receber)
          </button>
          <button type="button" onClick={() => { setTipo("pagar"); setNovoNome(""); }} className={botaoTipo("pagar")}>
            Eu devo (a pagar)
          </button>
        </div>
        <Campo rotulo={tipo === "receber" ? "Quem te deve" : "Para quem você deve"}>
          <SeletorFornecedor
            key={tipo}
            tipoNovo={tipo === "receber" ? "cliente" : "fornecedor"}
            fornecedores={pessoas}
            valor={pessoa}
            aoMudar={setPessoa}
            aoDigitar={setNovoNome}
          />
        </Campo>
        <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <Campo rotulo="Descrição *">
            <Input value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="ex.: empréstimo, aluguel, acerto…" maxLength={200} />
          </Campo>
          <Campo rotulo="Valor total (R$) *">
            <Input inputMode="decimal" value={valor} onChange={(e) => { setValor(e.target.value); setAjustes({}); }} placeholder="0,00" />
          </Campo>
        </div>
        <Campo rotulo="Quando foi o negócio" dica="Registrando depois? Coloque o dia em que aconteceu: a idade da dívida conta daí.">
          <Input type="date" max={hoje} value={negocio} onChange={(e) => setNegocio(e.target.value)} className="sm:max-w-[200px]" />
        </Campo>
      </section>

      <section className="space-y-3 rounded-xl border border-line bg-card p-4">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-bg p-1 text-sm">
          {(["livre", "fixas"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModo(m)}
              className={cn("rounded-md py-2", modo === m ? "bg-hover font-medium text-fg" : "text-muted")}
            >
              {m === "livre" ? "Valor livre" : "Parcelas fixas"}
            </button>
          ))}
        </div>

        {modo === "livre" ? (
          <>
            <p className="text-xs text-muted">Paga quando e quanto der. Cada pagamento abate do total.</p>
            <Campo rotulo="Combinado para (opcional)">
              <Input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} />
            </Campo>
          </>
        ) : (
          <>
            <div className="flex gap-1 text-xs">
              {(["vezes", "valor"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => { setDividir(d); setAjustes({}); }}
                  className={cn("rounded-md border px-2.5 py-1", dividir === d ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted")}
                >
                  {d === "vezes" ? "Dividir em N vezes" : "Valor por vez (ex.: R$ 100 por semana)"}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {dividir === "vezes" ? (
                <Campo rotulo="Parcelas">
                  <Input
                    type="number"
                    min={2}
                    max={120}
                    value={n}
                    onChange={(e) => { setN(Math.max(1, Math.min(120, Number(e.target.value) || 1))); setAjustes({}); }}
                  />
                </Campo>
              ) : (
                <Campo rotulo="Valor por vez (R$)">
                  <Input inputMode="decimal" value={porVez} onChange={(e) => { setPorVez(e.target.value); setAjustes({}); }} placeholder="100,00" />
                </Campo>
              )}
              <Campo rotulo="1ª parcela">
                <Input type="date" value={primeiro} onChange={(e) => { setPrimeiro(e.target.value); setAjustes({}); }} />
              </Campo>
              <Campo rotulo="A cada">
                <select
                  value={intervalo}
                  onChange={(e) => { setIntervalo(e.target.value as Intervalo); setAjustes({}); }}
                  className="w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm outline-none focus:border-accent"
                >
                  <option value="mensal">Mês</option>
                  <option value="quinzenal">15 dias</option>
                  <option value="semanal">Semana</option>
                </select>
              </Campo>
            </div>
            {linhas.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] text-faint">
                  {linhas.length} parcela{linhas.length > 1 ? "s" : ""}. Dá para mudar valor e data de cada uma; a última fecha o total sozinha.
                </p>
                {linhas.map((l) => (
                  <div key={l.numero} className="grid grid-cols-[2rem_1fr_1fr] items-center gap-2">
                    <span className="text-xs text-muted">{l.numero}ª</span>
                    {l.numero === linhas.length && linhas.length > 1 ? (
                      <span className="px-3 text-sm tabular-nums" title="A última fecha o total sozinha">
                        {l.valor} <span className="text-[11px] text-faint">(o que falta)</span>
                      </span>
                    ) : (
                      <Input
                        inputMode="decimal"
                        value={l.valor}
                        onChange={(e) => setAjustes((a) => ({ ...a, [l.numero]: { ...a[l.numero], valor: e.target.value } }))}
                        className="py-1.5"
                      />
                    )}
                    <Input
                      type="date"
                      value={l.vencimento}
                      onChange={(e) => setAjustes((a) => ({ ...a, [l.numero]: { ...a[l.numero], vencimento: e.target.value } }))}
                      className="py-1.5"
                    />
                  </div>
                ))}
                {erroPlano && <p className="text-xs text-red-400">{erroPlano}</p>}
              </div>
            )}
          </>
        )}
      </section>

      <section className="rounded-xl border border-line bg-card p-4">
        {!emPanico && (
          <Campo rotulo="Modo pânico" dica="Negócio some quando o modo pânico estiver ligado; pessoal continua aparecendo.">
            <SeletorPanico valor={panico} mudar={setPanico} />
          </Campo>
        )}
        <Campo rotulo="Observações">
          <Textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} />
        </Campo>
      </section>

      <Erro>{erro}</Erro>
      <Botao onClick={salvar} disabled={pendente || !total || !descricao.trim() || !!erroPlano}>
        {pendente ? "Salvando…" : "Criar conta"}
      </Botao>
    </div>
  );
}
