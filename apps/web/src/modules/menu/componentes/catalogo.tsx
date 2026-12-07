"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Download, FileLock2, Menu as Tracinhos, Paintbrush, Share2 } from "lucide-react";
import { toast } from "sonner";
import { formatGrams, ordenarFaixas, stockLevel } from "@ct/core";
import { ControleOrdem, useOrdenacao, type OpcaoOrdem } from "@/components/ui/ordenacao";
import { cn } from "@/lib/cn";
import { canvasParaBlob, capturarElemento } from "@/lib/captura";
import { hojeISO } from "@/lib/datas";
import { atualizarMenuProduto } from "@/modules/produtos/acoes";
import type { ProdutoCardDados } from "@/modules/produtos/componentes/card";
import { EditarPrecos } from "@/modules/produtos/componentes/editar-precos";
import { FotoTrocavel } from "@/modules/produtos/componentes/foto-trocavel";
import { limitesDe, tabelaDe, type EstiloMenu } from "@/modules/produtos/tipos";
import { salvarPrefsMenu } from "../acoes";
import type { DescricaoVitrine, PrefsMenu } from "../tipos";
import { EscolherDescricao } from "./escolher-descricao";
import { CardCardapio } from "./card-cardapio";
import { CabecalhoCartaz, EditarCabecalho } from "./cabecalho-menu";
import { EscolherCor } from "./escolher-cor";
import { SalvarPdf } from "./salvar-pdf";
import { FiltroGruposBotao } from "@/modules/grupos/componentes/filtro-grupos";
import { filtroValido, passaNoFiltro, type Grupos } from "@/modules/grupos/tipos";

const ORDEM_FIXA: OpcaoOrdem<ProdutoCardDados>[] = [
  { id: "estilo", rotulo: "Premium primeiro", valor: (p) => ({ premium: 0, top: 1, simples: 2 })[p.menu_estilo] },
  { id: "nome", rotulo: "Nome", valor: (p) => p.nome },
  { id: "preco", rotulo: "Preço", valor: (p) => p.preco_cents_por_grama, padrao: "desc" },
  { id: "estoque", rotulo: "Estoque", valor: (p) => p.estoque_dg, padrao: "desc" },
];

const ESTILOS: { id: EstiloMenu; rotulo: string; cor: string }[] = [
  { id: "simples", rotulo: "Simples", cor: "border-line" },
  { id: "top", rotulo: "Top ✦", cor: "border-emerald-400/60 text-emerald-300" },
  { id: "premium", rotulo: "Premium ★", cor: "border-amber-400/70 text-amber-300" },
];

/** Controles de aparência de um produto (só aparecem em "Personalizar"; não saem na imagem). */
function AjustesCard({ p, descricoes }: { p: ProdutoCardDados; descricoes: DescricaoVitrine[] }) {
  const [, iniciar] = useTransition();
  const [selo, setSelo] = useState(p.menu_selo ?? "");
  const salvar = (dados: Parameters<typeof atualizarMenuProduto>[1]) =>
    iniciar(async () => {
      try {
        await atualizarMenuProduto(p.id, dados);
      } catch (e) {
        toast.error((e as Error).message);
      }
    });
  const faixas = ordenarFaixas(tabelaDe(p));

  return (
    <div data-nao-exportar className="mt-4 space-y-3 rounded-xl border border-dashed border-white/15 bg-black/30 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted">Estilo:</span>
        {ESTILOS.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => salvar({ menu_estilo: e.id })}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-semibold",
              e.cor,
              p.menu_estilo === e.id ? "bg-white/10 ring-2 ring-white/30" : "opacity-70",
            )}
          >
            {e.rotulo}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <FotoTrocavel produtoId={p.id} url={p.foto_url} className="size-16 rounded-lg" />
        <p className="text-xs text-muted">
          Toque na foto para trocar. Dá para <strong className="text-fg">remover o fundo com IA</strong>, e ela fica ótima com “Foto saltada”.
        </p>
      </div>
      {p.menu_estilo === "premium" && <EscolherCor cor={p.menu_cor} salvar={(c) => salvar({ menu_cor: c })} />}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={p.menu_foto_destaque} onChange={(e) => salvar({ menu_foto_destaque: e.target.checked })} />
          Foto saltada (grande, para fora do card)
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={p.menu_efeito === "espectral"}
            onChange={(e) => salvar({ menu_efeito: e.target.checked ? "espectral" : "nenhum" })}
          />
          Efeito espectral ✨ (animado na tela; parado na imagem e no PDF)
        </label>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs text-muted">Faixa em destaque</span>
          <select
            value={p.menu_destaque_dg ?? ""}
            onChange={(e) => salvar({ menu_destaque_dg: e.target.value ? Number(e.target.value) : null })}
            className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm"
          >
            <option value="">Nenhuma</option>
            {faixas.map((f) => (
              <option key={f.minDg} value={f.minDg}>
                {formatGrams(f.minDg)}+
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs text-muted">Selo (opcional)</span>
          <input
            value={selo}
            maxLength={40}
            onChange={(e) => setSelo(e.target.value)}
            onBlur={() => selo !== (p.menu_selo ?? "") && salvar({ menu_selo: selo.trim() || null })}
            placeholder="ex.: + exótica do ano"
            className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm"
          />
        </label>
      </div>
      <EscolherDescricao p={p} descricoes={descricoes} salvar={salvar} />
      <EditarPrecos id={p.id} tabela={faixas} custo={p.custo_ref_cents_por_grama} />
    </div>
  );
}

/** Texto que vai no card: vitrine escolhida, padrão ou nada. */
export function descricaoDoMenu(p: ProdutoCardDados, descricoes: DescricaoVitrine[]): string | null {
  if (p.menu_sem_descricao) return null;
  const v = p.menu_descricao_id ? descricoes.find((d) => d.id === p.menu_descricao_id) : null;
  return v?.texto ?? p.descricao?.trim() ?? null;
}

export function Catalogo({
  produtos,
  prefs,
  descricoes,
  grupos,
}: {
  produtos: ProdutoCardDados[];
  prefs: PrefsMenu;
  descricoes: DescricaoVitrine[];
  grupos: Grupos;
}) {
  const [personalizando, setPersonalizando] = useState(false);
  const [soComEstoque, setSoComEstoque] = useState(true);
  const [menu, setMenu] = useState(prefs);
  /** Cópia sempre atual (o blur de um campo grava o que foi digitado, sem esperar o re-render). */
  const menuAtual = useRef(prefs);
  const { titulo, mostrar_estoque: mostrarEstoque } = menu;
  const [gerando, setGerando] = useState(false);
  const [pdfAberto, setPdfAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // Já carrega o que gera imagem/PDF ao abrir a tela: se o site atualizar no meio, o botão continua funcionando.
  useEffect(() => {
    import("html-to-image").catch(() => {});
    import("@cantoo/pdf-lib").catch(() => {});
  }, []);

  // Quais categorias/listas entram no Menu (fica salvo).
  const filtro = useMemo(() => filtroValido(menu.filtro, grupos), [menu.filtro, grupos]);
  const visiveis = useMemo(
    () =>
      produtos
        .filter((p) => !soComEstoque || stockLevel(p.estoque_dg, limitesDe(p)) !== "acabou")
        .filter((p) => passaNoFiltro(p, filtro, grupos)),
    [produtos, soComEstoque, filtro, grupos],
  );
  // Minha ordem (arrastando pelos 3 tracinhos): fica salva e vale para a imagem e o PDF.
  const [ordem, setOrdem] = useState<string[]>(prefs.ordem ?? []);
  const ORDEM = useMemo<OpcaoOrdem<ProdutoCardDados>[]>(() => {
    const pos = new Map(ordem.map((id, i) => [id, i]));
    return [{ id: "minha", rotulo: "Minha ordem", valor: (p) => pos.get(p.id) ?? 100_000 }, ...ORDEM_FIXA];
  }, [ordem]);
  const ord = useOrdenacao(visiveis, ORDEM, prefs.ordem?.length ? "minha" : "estilo");
  const [arrastando, setArrastando] = useState<string | null>(null);
  const ordemAtual = useRef(ordem);

  /** Começa a arrastar: a lista passa para "Minha ordem" partindo do que está na tela. */
  function pegar(id: string, e: React.PointerEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const todos = produtos.map((p) => p.id);
    let base: string[];
    if (ord.id !== "minha" || ord.dir !== "asc") {
      const naTela = ord.ordenados.map((p) => p.id);
      base = [...naTela, ...todos.filter((x) => !naTela.includes(x))];
      ord.escolher("minha");
    } else {
      const atual = ordemAtual.current.filter((x) => todos.includes(x));
      base = [...atual, ...todos.filter((x) => !atual.includes(x))];
    }
    ordemAtual.current = base;
    setOrdem(base);
    setArrastando(id);
  }
  function mover(e: React.PointerEvent) {
    if (!arrastando || !ref.current) return;
    const alvo = [...ref.current.querySelectorAll<HTMLElement>("[data-pid]")].find((c) => {
      const r = c.getBoundingClientRect();
      return e.clientY >= r.top && e.clientY <= r.bottom;
    });
    const alvoId = alvo?.dataset.pid;
    if (!alvoId || alvoId === arrastando) return;
    const de = ordemAtual.current.indexOf(arrastando);
    const para = ordemAtual.current.indexOf(alvoId);
    const lista = ordemAtual.current.filter((x) => x !== arrastando);
    const i = lista.indexOf(alvoId);
    lista.splice(para > de ? i + 1 : i, 0, arrastando);
    ordemAtual.current = lista;
    setOrdem(lista);
  }
  function soltar() {
    if (!arrastando) return;
    setArrastando(null);
    salvarPrefs({ ordem: ordemAtual.current });
  }

  function mudarPrefs(n: Partial<PrefsMenu>) {
    menuAtual.current = { ...menuAtual.current, ...n };
    setMenu(menuAtual.current);
  }
  function salvarPrefs(n: Partial<PrefsMenu>) {
    mudarPrefs(n);
    salvarPrefsMenu(menuAtual.current).catch((e: Error) => toast.error(e.message));
  }

  /** Opções de captura: o clone herda a margem do mx-auto e sai deslocado/cortado; na imagem não tem margem. */
  const opcoesCaptura = {
    backgroundColor: "#0b0d10",
    style: { margin: "0" },
    filter: (n: HTMLElement) => !(n instanceof HTMLElement && n.dataset.naoExportar !== undefined),
  };

  /** Cardápio inteiro em JPG (para o PDF protegido). */
  async function capturarJpg(): Promise<ArrayBuffer> {
    if (!ref.current) throw new Error("Cardápio não encontrado.");
    const canvas = await capturarElemento(ref.current, opcoesCaptura);
    return (await canvasParaBlob(canvas, "image/jpeg", 0.92)).arrayBuffer();
  }

  function baixarArquivo(blob: Blob, nome: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  /** Gera uma imagem do catálogo inteiro (mesmo maior que a tela) e compartilha/baixa. */
  async function exportar(modo: "compartilhar" | "baixar") {
    if (!ref.current) return;
    setGerando(true);
    try {
      const canvas = await capturarElemento(ref.current, opcoesCaptura);
      const blob = await canvasParaBlob(canvas, "image/png");
      const nome = `cardapio-${hojeISO()}.png`;
      const arquivo = new File([blob], nome, { type: "image/png" });
      if (modo === "compartilhar" && navigator.canShare?.({ files: [arquivo] })) {
        try {
          await navigator.share({ files: [arquivo], title: titulo });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
          // Celular recusa compartilhar quando a imagem demorou a ficar pronta ("toque expirou"): baixa no lugar.
        }
      }
      baixarArquivo(blob, nome);
      toast.success("Imagem do cardápio salva.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error((e as Error).message || "Falha ao gerar a imagem.");
    } finally {
      setGerando(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportar("compartilhar")}
            disabled={gerando || personalizando}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
          >
            <Share2 size={16} /> {gerando ? "Gerando…" : "Compartilhar cardápio"}
          </button>
          <button
            type="button"
            onClick={() => exportar("baixar")}
            disabled={gerando || personalizando}
            title="Salvar imagem"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-2 text-sm text-muted disabled:opacity-50"
          >
            <Download size={16} /> Salvar imagem
          </button>
          <button
            type="button"
            onClick={() => setPdfAberto((v) => !v)}
            disabled={gerando || personalizando}
            title="Salvar o cardápio inteiro em PDF com senha"
            className={cn(
              "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm disabled:opacity-50",
              pdfAberto ? "border-accent/50 bg-accent/10 text-accent" : "border-line bg-card text-muted",
            )}
          >
            <FileLock2 size={16} /> PDF com senha
          </button>
          <button
            type="button"
            onClick={() => setPersonalizando((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm",
              personalizando ? "border-orange-500/50 bg-orange-500/10 text-orange-300" : "border-line bg-card text-muted",
            )}
          >
            <Paintbrush size={15} /> {personalizando ? "Concluir" : "Personalizar"}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FiltroGruposBotao grupos={grupos} valor={filtro} mudar={(f) => salvarPrefs({ filtro: f })} />
          <button
            type="button"
            onClick={() => setSoComEstoque((v) => !v)}
            className={cn("rounded-lg border px-3 py-2 text-sm", soComEstoque ? "border-accent/50 text-accent" : "border-line text-muted")}
          >
            {soComEstoque ? "Só com estoque" : "Todos"}
          </button>
          <ControleOrdem opcoes={ORDEM} {...ord} />
        </div>
      </div>
      {pdfAberto && !personalizando && (
        <div className="mx-auto max-w-xl">
          <SalvarPdf titulo={titulo} capturarJpg={capturarJpg} onFechar={() => setPdfAberto(false)} />
        </div>
      )}
      {personalizando && (
        <p className="text-xs text-muted">
          Escolha o estilo de cada card, a faixa em destaque e um selo. Os controles tracejados não aparecem na imagem.
        </p>
      )}

      {/* Tudo dentro daqui vira a imagem do cardápio. */}
      <div
        ref={ref}
        className="mx-auto max-w-xl space-y-4 rounded-3xl bg-[radial-gradient(ellipse_at_top,rgba(52,211,153,0.12),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(251,191,36,0.08),transparent_60%)] bg-bg p-4 sm:p-6"
      >
        <header className="space-y-3 pb-1">
          <CabecalhoCartaz prefs={menu} />
          {personalizando && <EditarCabecalho prefs={menu} mudar={mudarPrefs} salvar={salvarPrefs} />}
        </header>

        {ord.ordenados.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">Nada para mostrar.</p>
        ) : (
          ord.ordenados.map((p) => (
            <div key={p.id} data-pid={p.id} className={cn("relative transition-opacity", arrastando === p.id && "opacity-60")}>
            <button
              type="button"
              data-nao-exportar
              aria-label={`Arrastar ${p.nome} para cima ou para baixo`}
              title="Arraste para mudar a ordem"
              onPointerDown={(e) => pegar(p.id, e)}
              onPointerMove={mover}
              onPointerUp={soltar}
              onPointerCancel={soltar}
              className="absolute -left-2 top-3 z-30 cursor-grab touch-none rounded-lg border border-line bg-panel/90 p-1.5 text-muted shadow active:cursor-grabbing sm:-left-3"
            >
              <Tracinhos size={16} />
            </button>
            <CardCardapio
              mostrarEstoque={mostrarEstoque}
              d={{
                nome: p.nome,
                categoria: p.categoria,
                foto_url: p.foto_url,
                estoque_dg: p.estoque_dg,
                faixas: tabelaDe(p),
                estilo: p.menu_estilo ?? "simples",
                destaqueDg: p.menu_destaque_dg,
                selo: p.menu_selo,
                descricao: descricaoDoMenu(p, descricoes),
                cor: p.menu_cor,
                fotoDestaque: p.menu_foto_destaque,
                efeito: p.menu_efeito,
              }}
            >
              {personalizando && <AjustesCard p={p} descricoes={descricoes.filter((d) => d.produto_id === p.id)} />}
            </CardCardapio>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
