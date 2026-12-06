"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { Check, GripVertical, Import, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import {
  colocarNaLista,
  criarCategoria,
  criarLista,
  definirCategoria,
  desfazerExclusaoGrupo,
  excluirCategoria,
  excluirLista,
  moverDeLista,
  renomearCategoria,
  renomearLista,
  tirarDaLista,
} from "../acoes";
import type { Grupos } from "../tipos";

export interface ProdutoOrg {
  id: string;
  nome: string;
  categoria: string | null;
  foto_url: string | null;
}

type Aba = "categorias" | "listas";
/** Coluna: "" = Sem categoria / Sem lista; senão o nome da categoria ou o id da lista. */
type Arrasto = { id: string; de: string; x: number; y: number };

const desfazer = (exclusao: string) =>
  toast.promise(desfazerExclusaoGrupo(exclusao), { loading: "Desfazendo…", success: "Voltou.", error: (e: Error) => e.message });

/**
 * Quadro para organizar produtos arrastando: uma coluna por categoria (ou lista) e a coluna dos soltos.
 * Categoria: cada produto tem uma só. Lista: o produto pode estar em várias (arrastar move; "copiar" deixa nas duas).
 */
export function Organizar({ produtos, grupos }: { produtos: ProdutoOrg[]; grupos: Grupos }) {
  const [aba, setAba] = useState<Aba>("listas");
  const [busca, setBusca] = useState("");
  const [copiar, setCopiar] = useState(false);
  const [, iniciar] = useTransition();

  // Cópia local para a tela responder na hora; volta a seguir o servidor quando ele manda dados novos.
  const [base, setBase] = useState({ produtos, grupos });
  const [cats, setCats] = useState(() => new Map(produtos.map((p) => [p.id, p.categoria?.trim() || ""])));
  const [listas, setListas] = useState(grupos.listas);
  if (base.produtos !== produtos || base.grupos !== grupos) {
    setBase({ produtos, grupos });
    setCats(new Map(produtos.map((p) => [p.id, p.categoria?.trim() || ""])));
    setListas(grupos.listas);
  }

  const porId = useMemo(() => new Map(produtos.map((p) => [p.id, p])), [produtos]);
  const emLista = useMemo(() => new Set(listas.flatMap((l) => l.produtos)), [listas]);
  /** Sem lista E sem categoria: os que dá para "importar" de uma vez. */
  const soltos = produtos.filter((p) => !emLista.has(p.id) && !cats.get(p.id));
  const casa = (p: ProdutoOrg) => !busca || p.nome.toLocaleLowerCase("pt-BR").includes(busca.toLocaleLowerCase("pt-BR"));

  const colunas: { chave: string; nome: string; itens: ProdutoOrg[] }[] =
    aba === "categorias"
      ? [
          { chave: "", nome: "Sem categoria", itens: produtos.filter((p) => !cats.get(p.id)) },
          ...grupos.categorias.map((c) => ({ chave: c.nome, nome: c.nome, itens: produtos.filter((p) => cats.get(p.id) === c.nome) })),
        ]
      : [
          { chave: "", nome: "Sem lista", itens: produtos.filter((p) => !emLista.has(p.id)) },
          ...listas.map((l) => ({ chave: l.id, nome: l.nome, itens: l.produtos.map((id) => porId.get(id)).filter((p): p is ProdutoOrg => !!p) })),
        ];

  function rodar(f: () => Promise<unknown>) {
    iniciar(async () => {
      try {
        await f();
      } catch (e) {
        toast.error((e as Error).message);
        setCats(new Map(produtos.map((p) => [p.id, p.categoria?.trim() || ""])));
        setListas(grupos.listas);
      }
    });
  }

  /** Solta o produto `id` (que veio da coluna `de`) na coluna `para`. */
  function soltarEm(id: string, de: string, para: string) {
    if (de === para) return;
    if (aba === "categorias") {
      setCats((m) => new Map(m).set(id, para));
      rodar(() => definirCategoria([id], para || null));
      return;
    }
    const fica = copiar && de !== "" && para !== "";
    setListas((ls) =>
      ls.map((l) => {
        if (l.id === para && !l.produtos.includes(id)) return { ...l, produtos: [...l.produtos, id] };
        if (l.id === de && !fica) return { ...l, produtos: l.produtos.filter((x) => x !== id) };
        return l;
      }),
    );
    if (para === "") rodar(() => tirarDaLista(de, [id]));
    else if (de === "" || fica) rodar(() => colocarNaLista(para, [id]));
    else rodar(() => moverDeLista(de, para, [id]));
  }

  // ── Arrastar (dedo ou mouse) ──
  const [arrasto, setArrasto] = useState<Arrasto | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const arrastoRef = useRef<Arrasto | null>(null);
  const colunaEm = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-coluna]");
    return el ? (el.dataset.coluna ?? null) : null;
  };
  function pegar(id: string, de: string, e: React.PointerEvent<HTMLElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastoRef.current = { id, de, x: e.clientX, y: e.clientY };
    setArrasto(arrastoRef.current);
  }
  function mover(e: React.PointerEvent) {
    if (!arrastoRef.current) return;
    arrastoRef.current = { ...arrastoRef.current, x: e.clientX, y: e.clientY };
    setArrasto(arrastoRef.current);
    setSobre(colunaEm(e.clientX, e.clientY));
  }
  function soltar(e: React.PointerEvent) {
    const a = arrastoRef.current;
    arrastoRef.current = null;
    setArrasto(null);
    setSobre(null);
    if (!a) return;
    const para = colunaEm(e.clientX, e.clientY);
    if (para !== null) soltarEm(a.id, a.de, para);
  }

  // ── Criar ──
  const [novo, setNovo] = useState("");
  const [importar, setImportar] = useState(true);
  function criar() {
    const nome = novo.trim();
    if (!nome) return;
    setNovo("");
    if (aba === "categorias") {
      rodar(async () => {
        await criarCategoria(nome);
        if (importar && soltos.length) await definirCategoria(soltos.map((p) => p.id), nome);
        toast.success(`Categoria “${nome}” criada.`);
      });
    } else {
      rodar(async () => {
        await criarLista(nome, importar ? soltos.map((p) => p.id) : []);
        toast.success(`Lista “${nome}” criada.`);
      });
    }
  }

  function importarSoltos(chave: string) {
    if (!soltos.length) return void toast("Não há produtos sem lista e sem categoria.");
    const xs = soltos.map((p) => p.id);
    if (aba === "categorias") {
      setCats((m) => {
        const n = new Map(m);
        for (const x of xs) n.set(x, chave);
        return n;
      });
      rodar(() => definirCategoria(xs, chave));
    } else {
      setListas((ls) => ls.map((l) => (l.id === chave ? { ...l, produtos: [...l.produtos, ...xs] } : l)));
      rodar(() => colocarNaLista(chave, xs));
    }
  }

  function apagar(chave: string, nome: string) {
    rodar(async () => {
      const ex = aba === "categorias" ? await excluirCategoria(chave) : await excluirLista(chave);
      toast(`${aba === "categorias" ? "Categoria" : "Lista"} “${nome}” excluída.`, {
        duration: 10_000,
        action: { label: "Desfazer", onClick: () => desfazer(ex) },
      });
    });
  }

  const arrastado = arrasto ? porId.get(arrasto.id) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-line bg-card p-0.5">
          {(["listas", "categorias"] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAba(a)}
              className={cn("rounded-md px-3 py-1.5 text-sm", aba === a ? "bg-accent text-black font-semibold" : "text-muted hover:text-fg")}
            >
              {a === "listas" ? "Listas" : "Categorias"}
            </button>
          ))}
        </div>
        <label className="relative">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar produto…"
            className="w-44 rounded-lg border border-line bg-bg py-1.5 pl-8 pr-3 text-sm outline-none focus:border-accent"
          />
        </label>
        {aba === "listas" && (
          <label className="flex items-center gap-2 text-xs text-muted" title="Arrastando de uma lista para outra, o produto fica nas duas">
            <input type="checkbox" checked={copiar} onChange={(e) => setCopiar(e.target.checked)} />
            Copiar entre listas (fica nas duas)
          </label>
        )}
      </div>

      <form
        data-sem-rascunho
        onSubmit={(e) => {
          e.preventDefault();
          criar();
        }}
        className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-3"
      >
        <input
          value={novo}
          onChange={(e) => setNovo(e.target.value)}
          maxLength={60}
          placeholder={aba === "listas" ? "Nome da nova lista (ex.: Promoção da semana)" : "Nome da nova categoria"}
          className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-accent"
        />
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={importar} onChange={(e) => setImportar(e.target.checked)} />
          Já trazer os {soltos.length} sem lista e sem categoria
        </label>
        <button type="submit" disabled={!novo.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-black disabled:opacity-50">
          <Plus size={15} /> Criar {aba === "listas" ? "lista" : "categoria"}
        </button>
      </form>

      <p className="text-xs text-muted">
        Arraste pelo <GripVertical size={12} className="inline" /> para outra coluna.{" "}
        {aba === "listas" ? "Soltar em “Sem lista” tira o produto daquela lista." : "Cada produto fica em uma categoria só."}
      </p>

      <div className="flex snap-x gap-3 overflow-x-auto pb-2">
        {colunas.map((c) => (
          <Coluna
            key={(aba === "listas" ? "l" : "c") + c.chave}
            aba={aba}
            chave={c.chave}
            nome={c.nome}
            itens={c.itens.filter(casa)}
            total={c.itens.length}
            destaque={sobre === c.chave && arrasto?.de !== c.chave}
            arrastando={arrasto?.id ?? null}
            pegar={pegar}
            mover={mover}
            soltar={soltar}
            importar={c.chave ? () => importarSoltos(c.chave) : undefined}
            renomear={(para) =>
              rodar(async () => {
                if (aba === "categorias") await renomearCategoria(c.chave, para);
                else await renomearLista(c.chave, para);
              })
            }
            apagar={() => apagar(c.chave, c.nome)}
            temSoltos={soltos.length > 0}
          />
        ))}
      </div>

      {arrasto && arrastado && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-lg border border-accent bg-panel px-3 py-1.5 text-sm shadow-xl"
          style={{ left: arrasto.x, top: arrasto.y }}
        >
          {arrastado.nome}
        </div>
      )}
    </div>
  );
}

function Coluna({
  aba,
  chave,
  nome,
  itens,
  total,
  destaque,
  arrastando,
  pegar,
  mover,
  soltar,
  importar,
  renomear,
  apagar,
  temSoltos,
}: {
  aba: Aba;
  chave: string;
  nome: string;
  itens: ProdutoOrg[];
  total: number;
  destaque: boolean;
  arrastando: string | null;
  pegar: (id: string, de: string, e: React.PointerEvent<HTMLElement>) => void;
  mover: (e: React.PointerEvent) => void;
  soltar: (e: React.PointerEvent) => void;
  importar?: () => void;
  renomear: (para: string) => void;
  apagar: () => void;
  temSoltos: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(nome);
  const solta = chave === "";

  return (
    <section
      data-coluna={chave}
      className={cn(
        "flex w-64 shrink-0 snap-start flex-col rounded-xl border bg-card transition-colors",
        solta ? "border-dashed border-line" : "border-line",
        destaque && "border-accent bg-accent/10",
      )}
    >
      <header className="flex items-center gap-1.5 border-b border-line/60 px-3 py-2">
        {editando ? (
          <form
            data-sem-rascunho
            className="flex min-w-0 flex-1 items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (texto.trim() && texto.trim() !== nome) renomear(texto.trim());
              setEditando(false);
            }}
          >
            <input
              autoFocus
              value={texto}
              maxLength={60}
              onChange={(e) => setTexto(e.target.value)}
              className="min-w-0 flex-1 rounded-md border border-line bg-bg px-2 py-1 text-sm outline-none focus:border-accent"
            />
            <button type="submit" aria-label="Salvar nome" className="rounded p-1 text-emerald-400 hover:bg-hover">
              <Check size={14} />
            </button>
            <button type="button" aria-label="Cancelar" onClick={() => (setTexto(nome), setEditando(false))} className="rounded p-1 text-muted hover:bg-hover">
              <X size={14} />
            </button>
          </form>
        ) : (
          <>
            <h3 className={cn("min-w-0 flex-1 truncate text-sm font-semibold", solta && "text-muted")}>{nome}</h3>
            <span className="rounded-full bg-hover px-1.5 text-[11px] tabular-nums text-muted">{total}</span>
            {!solta && (
              <>
                {importar && temSoltos && (
                  <button type="button" onClick={importar} title="Trazer os produtos sem lista e sem categoria" className="rounded p-1 text-muted hover:bg-hover hover:text-fg">
                    <Import size={14} />
                  </button>
                )}
                <button type="button" onClick={() => (setTexto(nome), setEditando(true))} title="Renomear" className="rounded p-1 text-muted hover:bg-hover hover:text-fg">
                  <Pencil size={13} />
                </button>
                <button type="button" onClick={apagar} title={`Excluir ${aba === "listas" ? "lista" : "categoria"}`} className="rounded p-1 text-muted hover:bg-hover hover:text-red-400">
                  <Trash2 size={13} />
                </button>
              </>
            )}
          </>
        )}
      </header>
      <ul className="min-h-24 flex-1 space-y-1.5 p-2">
        {itens.map((p) => (
          <li
            key={p.id}
            className={cn("flex items-center gap-2 rounded-lg border border-line/70 bg-bg/60 px-1.5 py-1 text-sm", arrastando === p.id && "opacity-40")}
          >
            <button
              type="button"
              aria-label={`Arrastar ${p.nome}`}
              onPointerDown={(e) => pegar(p.id, chave, e)}
              onPointerMove={mover}
              onPointerUp={soltar}
              onPointerCancel={soltar}
              className="cursor-grab touch-none rounded p-1 text-faint hover:text-fg active:cursor-grabbing"
            >
              <GripVertical size={15} />
            </button>
            {p.foto_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.foto_url} alt="" className="size-7 shrink-0 rounded object-cover" />
            ) : (
              <span className="size-7 shrink-0 rounded bg-hover" />
            )}
            <span className="min-w-0 flex-1 truncate">{p.nome}</span>
          </li>
        ))}
        {itens.length === 0 && <li className="py-6 text-center text-xs text-faint">{total ? "Nada com essa busca." : "Solte produtos aqui."}</li>}
      </ul>
    </section>
  );
}
