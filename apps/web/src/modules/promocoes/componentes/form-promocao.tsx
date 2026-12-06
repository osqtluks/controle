"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { descreverPromo, dgToGrams, parseBRL, parseGrams, type ClassePromo, type ClientesPromo, type MinimoPromo, type ValorPromo } from "@ct/core";
import { cn } from "@/lib/cn";
import { salvarPromocao, type PromocaoForm } from "../acoes";
import { DIAS_SEMANA, NOME_CLASSE, type PromocaoLinha } from "../tipos";

const campo = "w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm";
const rotulo = "text-xs text-muted";
const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
const gramas = (dg: number) => dgToGrams(dg).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

function Pilula<T extends string>({ valor, atual, onClick, children }: { valor: T; atual: T; onClick: (v: T) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => onClick(valor)}
      aria-pressed={atual === valor}
      className={cn("rounded-lg border px-3 py-1.5 text-xs", atual === valor ? "border-accent bg-accent/10 font-semibold text-accent" : "border-line text-muted hover:text-fg")}
    >
      {children}
    </button>
  );
}

function Multi({ opcoes, marcados, onMudar, vazio }: { opcoes: { id: string; nome: string }[]; marcados: string[]; onMudar: (ids: string[]) => void; vazio: string }) {
  if (!opcoes.length) return <p className="text-xs text-faint">{vazio}</p>;
  return (
    <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-line p-2">
      {opcoes.map((o) => {
        const on = marcados.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onMudar(on ? marcados.filter((x) => x !== o.id) : [...marcados, o.id])}
            className={cn("rounded-full border px-2.5 py-1 text-xs", on ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:text-fg")}
          >
            {o.nome}
          </button>
        );
      })}
    </div>
  );
}

export function FormPromocao({
  inicial,
  produtos,
  categorias,
  pessoas,
  onFim,
}: {
  inicial?: PromocaoLinha;
  produtos: { id: string; nome: string }[];
  categorias: string[];
  pessoas: { id: string; nome: string }[];
  onFim: () => void;
}) {
  const [pendente, iniciar] = useTransition();
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [ativa, setAtiva] = useState(inicial?.ativa ?? true);
  const [classe, setClasse] = useState<ClassePromo>(inicial?.classe ?? "produtos");
  const v0 = inicial?.valor;
  const [tipoValor, setTipoValor] = useState<ValorPromo["tipo"]>(v0 && v0.tipo !== "freteGratis" ? v0.tipo : "percent");
  const [pct, setPct] = useState(v0?.tipo === "percent" ? String(v0.bps / 100) : v0?.tipo === "leveGanhe" ? String(v0.bps / 100) : "10");
  const [fixo, setFixo] = useState(v0?.tipo === "fixo" ? reais(v0.cents) : v0?.tipo === "porGrama" ? reais(v0.centsPorGrama) : "");
  const [compra, setCompra] = useState(v0?.tipo === "leveGanhe" ? gramas(v0.compraDg) : "10");
  const [ganha, setGanha] = useState(v0?.tipo === "leveGanhe" ? gramas(v0.ganhaDg) : "1");
  const [alvoTipo, setAlvoTipo] = useState(inicial?.alvo.tipo ?? "todos");
  const [alvoIds, setAlvoIds] = useState<string[]>(inicial?.alvo.tipo === "produtos" ? inicial.alvo.ids : []);
  const [alvoCats, setAlvoCats] = useState<string[]>(inicial?.alvo.tipo === "categorias" ? inicial.alvo.nomes : []);
  const [minTipo, setMinTipo] = useState<MinimoPromo["tipo"]>(inicial?.minimo.tipo ?? "nenhum");
  const [minTxt, setMinTxt] = useState(inicial?.minimo.tipo === "gramas" ? gramas(inicial.minimo.dg) : inicial?.minimo.tipo === "valor" ? reais(inicial.minimo.cents) : "");
  const [cliTipo, setCliTipo] = useState<ClientesPromo["tipo"]>(inicial?.clientes.tipo ?? "todos");
  const c0 = inicial?.clientes;
  const [cliIds, setCliIds] = useState<string[]>(c0?.tipo === "pessoas" ? c0.ids : []);
  const [cliNum, setCliNum] = useState(c0?.tipo === "sumidos" ? String(c0.dias) : c0?.tipo === "nCompraMes" ? String(c0.n) : cliTipo === "sumidos" ? "30" : "1");
  const [cliFlag, setCliFlag] = useState<"colaborador" | "entregador">(c0?.tipo === "marcacao" ? c0.flag : "colaborador");
  const [inicio, setInicio] = useState(inicial?.inicio ?? "");
  const [fim, setFim] = useState(inicial?.fim ?? "");
  const [dias, setDias] = useState<number[]>(inicial?.dias ?? []);
  const [horaDe, setHoraDe] = useState(inicial?.hora_de?.slice(0, 5) ?? "");
  const [horaAte, setHoraAte] = useState(inicial?.hora_ate?.slice(0, 5) ?? "");
  const [limTotal, setLimTotal] = useState(inicial?.limite_total ? String(inicial.limite_total) : "");
  const [limCli, setLimCli] = useState(inicial?.limite_por_cliente ? String(inicial.limite_por_cliente) : "");
  const [combina, setCombina] = useState<Record<ClassePromo, boolean>>(inicial?.combina ?? { produtos: false, pedido: false, frete: true });
  const [prioridade, setPrioridade] = useState(String(inicial?.prioridade ?? 10));

  function montar(): PromocaoForm | string {
    let valor: ValorPromo;
    const bps = Math.round(Number(pct.replace(",", ".")) * 100);
    if (classe === "frete") valor = { tipo: "freteGratis" };
    else if (tipoValor === "percent") valor = { tipo: "percent", bps };
    else if (tipoValor === "fixo") {
      const c = parseBRL(fixo);
      if (c === null || c <= 0) return "Valor do desconto inválido. Ex.: 20,00";
      valor = { tipo: "fixo", cents: c };
    } else if (tipoValor === "porGrama") {
      const c = parseBRL(fixo);
      if (c === null || c < 0) return "Preço por grama inválido. Ex.: 80,00";
      valor = { tipo: "porGrama", centsPorGrama: c };
    } else {
      const a = parseGrams(compra);
      const b = parseGrams(ganha);
      if (!a || !b) return "Gramas do “leve e ganhe” inválidas.";
      valor = { tipo: "leveGanhe", compraDg: a, ganhaDg: b, bps: bps || 10000 };
    }
    let minimo: MinimoPromo = { tipo: "nenhum" };
    if (minTipo === "gramas") {
      const g = parseGrams(minTxt);
      if (!g) return "Mínimo em gramas inválido.";
      minimo = { tipo: "gramas", dg: g };
    } else if (minTipo === "valor") {
      const c = parseBRL(minTxt);
      if (!c) return "Valor mínimo inválido.";
      minimo = { tipo: "valor", cents: c };
    }
    const n = Math.round(Number(cliNum));
    const clientes: ClientesPromo =
      cliTipo === "pessoas"
        ? { tipo: "pessoas", ids: cliIds }
        : cliTipo === "sumidos"
          ? { tipo: "sumidos", dias: n }
          : cliTipo === "nCompraMes"
            ? { tipo: "nCompraMes", n }
            : cliTipo === "marcacao"
              ? { tipo: "marcacao", flag: cliFlag }
              : { tipo: cliTipo };
    return {
      id: inicial?.id,
      nome,
      ativa,
      classe,
      valor,
      alvo: classe !== "produtos" || alvoTipo === "todos" ? { tipo: "todos" } : alvoTipo === "produtos" ? { tipo: "produtos", ids: alvoIds } : { tipo: "categorias", nomes: alvoCats },
      minimo,
      clientes,
      inicio: inicio || null,
      fim: fim || null,
      dias,
      hora_de: horaDe && horaAte ? horaDe : null,
      hora_ate: horaDe && horaAte ? horaAte : null,
      limite_total: limTotal ? Math.round(Number(limTotal)) : null,
      limite_por_cliente: limCli ? Math.round(Number(limCli)) : null,
      combina,
      prioridade: Math.round(Number(prioridade)) || 10,
    };
  }

  const montado = montar();
  const previa = typeof montado === "string" ? null : descreverPromo(montado);

  function salvar() {
    const f = montar();
    if (typeof f === "string") return void toast.error(f);
    iniciar(async () => {
      const r = await salvarPromocao(f);
      if ("erro" in r) return void toast.error(r.erro);
      toast.success(inicial ? "Promoção atualizada." : "Promoção criada.");
      onFim();
    });
  }

  return (
    <div data-rascunho="promocao" className="space-y-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="space-y-1">
          <span className={rotulo}>Nome (aparece na venda)</span>
          <input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} placeholder="ex.: Happy hour de sexta" />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-xs">
          <input type="checkbox" checked={ativa} onChange={(e) => setAtiva(e.target.checked)} /> Ativa
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend className={rotulo}>Onde o desconto vale</legend>
        <div className="flex flex-wrap gap-2">
          {(["produtos", "pedido", "frete"] as const).map((c) => (
            <Pilula key={c} valor={c} atual={classe} onClick={setClasse}>
              {NOME_CLASSE[c]}
            </Pilula>
          ))}
        </div>
      </fieldset>

      {classe !== "frete" && (
        <fieldset className="space-y-2">
          <legend className={rotulo}>Desconto</legend>
          <div className="flex flex-wrap gap-2">
            <Pilula valor="percent" atual={tipoValor} onClick={setTipoValor}>
              Porcentagem
            </Pilula>
            <Pilula valor="fixo" atual={tipoValor} onClick={setTipoValor}>
              Valor fixo
            </Pilula>
            {classe === "produtos" && (
              <>
                <Pilula valor="porGrama" atual={tipoValor} onClick={setTipoValor}>
                  Novo preço por grama
                </Pilula>
                <Pilula valor="leveGanhe" atual={tipoValor} onClick={setTipoValor}>
                  Leve X g, ganhe Y g
                </Pilula>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tipoValor === "percent" && (
              <>
                <input className={cn(campo, "w-24 text-right")} inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} aria-label="Porcentagem" /> %
              </>
            )}
            {(tipoValor === "fixo" || tipoValor === "porGrama") && (
              <>
                R$ <input className={cn(campo, "w-32 text-right")} inputMode="decimal" value={fixo} onChange={(e) => setFixo(e.target.value)} aria-label="Valor" placeholder="0,00" />
                <span className="text-xs text-muted">{tipoValor === "porGrama" ? "por grama" : classe === "produtos" ? "por item" : "no pedido"}</span>
              </>
            )}
            {tipoValor === "leveGanhe" && (
              <>
                leve <input className={cn(campo, "w-20 text-right")} inputMode="decimal" value={compra} onChange={(e) => setCompra(e.target.value)} aria-label="Gramas compradas" /> g, ganhe{" "}
                <input className={cn(campo, "w-20 text-right")} inputMode="decimal" value={ganha} onChange={(e) => setGanha(e.target.value)} aria-label="Gramas ganhas" /> g com{" "}
                <input className={cn(campo, "w-20 text-right")} inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} aria-label="Desconto nas gramas ganhas" /> % off
                <span className="text-xs text-muted">(100% = grátis)</span>
              </>
            )}
          </div>
        </fieldset>
      )}

      {classe === "produtos" && (
        <fieldset className="space-y-2">
          <legend className={rotulo}>Em quais produtos</legend>
          <div className="flex flex-wrap gap-2">
            <Pilula valor="todos" atual={alvoTipo} onClick={setAlvoTipo}>
              Todos
            </Pilula>
            <Pilula valor="produtos" atual={alvoTipo} onClick={setAlvoTipo}>
              Produtos escolhidos
            </Pilula>
            <Pilula valor="categorias" atual={alvoTipo} onClick={setAlvoTipo}>
              Categorias
            </Pilula>
          </div>
          {alvoTipo === "produtos" && <Multi opcoes={produtos} marcados={alvoIds} onMudar={setAlvoIds} vazio="Nenhum produto." />}
          {alvoTipo === "categorias" && <Multi opcoes={categorias.map((c) => ({ id: c, nome: c }))} marcados={alvoCats} onMudar={setAlvoCats} vazio="Nenhum produto tem categoria." />}
        </fieldset>
      )}

      <fieldset className="space-y-2">
        <legend className={rotulo}>Mínimo para valer</legend>
        <div className="flex flex-wrap items-center gap-2">
          <Pilula valor="nenhum" atual={minTipo} onClick={setMinTipo}>
            Nenhum
          </Pilula>
          <Pilula valor="gramas" atual={minTipo} onClick={setMinTipo}>
            Em gramas
          </Pilula>
          <Pilula valor="valor" atual={minTipo} onClick={setMinTipo}>
            Em valor
          </Pilula>
          {minTipo !== "nenhum" && (
            <span className="inline-flex items-center gap-1">
              {minTipo === "valor" && "R$"}
              <input className={cn(campo, "w-28 text-right")} inputMode="decimal" value={minTxt} onChange={(e) => setMinTxt(e.target.value)} aria-label="Mínimo" />
              {minTipo === "gramas" && "g"}
            </span>
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className={rotulo}>Quem pode usar</legend>
        <div className="flex flex-wrap items-center gap-2">
          <Pilula valor="todos" atual={cliTipo} onClick={setCliTipo}>
            Todos
          </Pilula>
          <Pilula valor="novos" atual={cliTipo} onClick={setCliTipo}>
            Primeira compra
          </Pilula>
          <Pilula valor="sumidos" atual={cliTipo} onClick={(v) => (setCliTipo(v), setCliNum("30"))}>
            Sumidos
          </Pilula>
          <Pilula valor="nCompraMes" atual={cliTipo} onClick={(v) => (setCliTipo(v), setCliNum("3"))}>
            Nª compra do mês
          </Pilula>
          <Pilula valor="marcacao" atual={cliTipo} onClick={setCliTipo}>
            Colaborador/Entregador
          </Pilula>
          <Pilula valor="pessoas" atual={cliTipo} onClick={setCliTipo}>
            Pessoas escolhidas
          </Pilula>
        </div>
        {cliTipo === "sumidos" && (
          <span className="inline-flex items-center gap-1 text-xs">
            sem comprar há <input className={cn(campo, "w-20 text-right")} type="number" min={1} value={cliNum} onChange={(e) => setCliNum(e.target.value)} aria-label="Dias sem comprar" /> dias ou mais
          </span>
        )}
        {cliTipo === "nCompraMes" && (
          <span className="inline-flex items-center gap-1 text-xs">
            na <input className={cn(campo, "w-16 text-right")} type="number" min={1} max={31} value={cliNum} onChange={(e) => setCliNum(e.target.value)} aria-label="Número da compra no mês" />ª compra do mês
          </span>
        )}
        {cliTipo === "marcacao" && (
          <div className="flex gap-2">
            <Pilula valor="colaborador" atual={cliFlag} onClick={setCliFlag}>
              Colaborador
            </Pilula>
            <Pilula valor="entregador" atual={cliFlag} onClick={setCliFlag}>
              Entregador
            </Pilula>
          </div>
        )}
        {cliTipo === "pessoas" && <Multi opcoes={pessoas} marcados={cliIds} onMudar={setCliIds} vazio="Nenhuma pessoa." />}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className={rotulo}>Quando</legend>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          de <input type="date" className={cn(campo, "w-auto")} value={inicio} onChange={(e) => setInicio(e.target.value)} aria-label="Início" />
          até <input type="date" className={cn(campo, "w-auto")} value={fim} onChange={(e) => setFim(e.target.value)} aria-label="Fim" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DIAS_SEMANA.map((d, i) => (
            <button
              key={d}
              type="button"
              aria-pressed={dias.includes(i)}
              onClick={() => setDias((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))}
              className={cn("rounded-full border px-2.5 py-1 text-xs", dias.includes(i) ? "border-accent bg-accent/15 text-accent" : "border-line text-muted")}
            >
              {d}
            </button>
          ))}
          <span className="self-center text-[11px] text-faint">{dias.length ? "" : "nenhum marcado = todos os dias"}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          horário das <input type="time" className={cn(campo, "w-auto")} value={horaDe} onChange={(e) => setHoraDe(e.target.value)} aria-label="Hora inicial" /> às{" "}
          <input type="time" className={cn(campo, "w-auto")} value={horaAte} onChange={(e) => setHoraAte(e.target.value)} aria-label="Hora final" />
          <span className="text-faint">(vazio = o dia todo)</span>
        </div>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1">
          <span className={rotulo}>Limite total de usos</span>
          <input className={campo} type="number" min={1} value={limTotal} onChange={(e) => setLimTotal(e.target.value)} placeholder="sem limite" />
        </label>
        <label className="space-y-1">
          <span className={rotulo}>Limite por cliente</span>
          <input className={campo} type="number" min={1} value={limCli} onChange={(e) => setLimCli(e.target.value)} placeholder="sem limite" />
        </label>
        <label className="space-y-1">
          <span className={rotulo}>Prioridade (menor vence)</span>
          <input className={campo} type="number" min={0} max={1000} value={prioridade} onChange={(e) => setPrioridade(e.target.value)} />
        </label>
      </fieldset>

      <fieldset className="space-y-1">
        <legend className={rotulo}>Combina com outras promoções de…</legend>
        <div className="flex flex-wrap gap-4 text-xs">
          {(["produtos", "pedido", "frete"] as const).map((c) => (
            <label key={c} className="flex items-center gap-1.5">
              <input type="checkbox" checked={combina[c]} onChange={(e) => setCombina((x) => ({ ...x, [c]: e.target.checked }))} /> {NOME_CLASSE[c]}
            </label>
          ))}
        </div>
        <p className="text-[11px] text-faint">Quando duas não combinam, o sistema escolhe sozinho a que dá mais desconto ao cliente.</p>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <span className="text-xs text-fuchsia-300">{previa ? `🏷️ ${previa}` : typeof montado === "string" ? montado : ""}</span>
        <div className="flex gap-2">
          <button type="button" onClick={onFim} className="rounded-lg border border-line px-4 py-2 text-sm text-muted hover:text-fg">
            Cancelar
          </button>
          <button type="button" onClick={salvar} disabled={pendente || !nome.trim()} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-40">
            {inicial ? "Salvar" : "Criar promoção"}
          </button>
        </div>
      </div>
    </div>
  );
}
