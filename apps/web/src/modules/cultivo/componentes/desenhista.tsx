"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { Copy, Merge, Plus, Save, Split, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { areasPorGrupo, areaUniao, celulasUniao, contornoUniao, formatArea, type Retangulo } from "@ct/core";
import { cn } from "@/lib/cn";
import { posicionarPlanta, salvarFormas } from "../acoes";
import type { Planta } from "../tipos";

const SNAP = 5; // cm
const CORES = ["#34d399", "#60a5fa", "#f59e0b", "#a78bfa", "#f472b6", "#22d3ee"];
const snap = (v: number) => Math.round(v / SNAP) * SNAP;
const novoId = () => Math.random().toString(36).slice(2, 8);

/** Diâmetro aproximado do vaso (cm) pelo volume: cilindro com altura ≈ diâmetro. */
const diametroVaso = (litros: number | null) => (litros ? Math.round(Math.cbrt((litros * 1000 * 4) / Math.PI)) : 30);

type Arrasto =
  | { tipo: "mover"; ids: string[]; x0: number; y0: number; orig: Retangulo[] }
  | { tipo: "redim"; id: string; x0: number; y0: number; orig: Retangulo }
  | { tipo: "planta"; id: string; dx: number; dy: number };

export function Desenhista({
  ambienteId,
  formasIniciais,
  plantas,
  alturaCm,
  luzWatts,
}: {
  ambienteId: string;
  formasIniciais: Retangulo[];
  plantas: Planta[];
  alturaCm: number | null;
  luzWatts: number | null;
}) {
  const [formas, setFormas] = useState<Retangulo[]>(formasIniciais);
  const [hist, setHist] = useState<Retangulo[][]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [multi, setMulti] = useState(false);
  const [sujo, setSujo] = useState(false);
  const [texto, setTexto] = useState("");
  const [posPlantas, setPosPlantas] = useState(() => new Map(plantas.map((p) => [p.id, p.pos_x !== null && p.pos_y !== null ? { x: p.pos_x, y: p.pos_y } : null])));
  const arrasto = useRef<Arrasto | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [pendente, iniciar] = useTransition();

  const grupos = useMemo(() => areasPorGrupo(formas), [formas]);
  const corDe = useMemo(() => new Map(grupos.map((g, i) => [g.grupo, CORES[i % CORES.length]!])), [grupos]);
  const total = useMemo(() => areaUniao(formas), [formas]);
  const caixa = useMemo(() => {
    const xs = formas.flatMap((r) => [r.x, r.x + r.w]);
    const ys = formas.flatMap((r) => [r.y, r.y + r.h]);
    const minX = Math.min(0, ...xs) - 30;
    const minY = Math.min(0, ...ys) - 30;
    const maxX = Math.max(200, ...xs) + 30;
    const maxY = Math.max(200, ...ys) + 30;
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }, [formas]);
  const um = sel.size === 1 ? formas.find((r) => sel.has(r.id)) : undefined;
  const fonte = Math.max(8, caixa.w / 45);

  function mudar(nova: Retangulo[]) {
    setHist((h) => [...h.slice(-30), formas]);
    setFormas(nova);
    setSujo(true);
  }

  function ponto(e: React.PointerEvent): { x: number; y: number } {
    const s = svg.current!;
    const p = s.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const r = p.matrixTransform(s.getScreenCTM()!.inverse());
    return { x: r.x, y: r.y };
  }

  function tocarRet(e: React.PointerEvent, r: Retangulo) {
    e.stopPropagation();
    const somar = multi || e.shiftKey || e.ctrlKey || e.metaKey;
    const novo = new Set(somar ? sel : []);
    if (somar && sel.has(r.id)) novo.delete(r.id);
    else novo.add(r.id);
    setSel(novo);
    const p = ponto(e);
    const ids = [...novo].filter((id) => id === r.id || novo.has(id));
    arrasto.current = { tipo: "mover", ids, x0: p.x, y0: p.y, orig: formas };
    (e.target as Element).setPointerCapture(e.pointerId);
  }

  function tocarAlca(e: React.PointerEvent, r: Retangulo) {
    e.stopPropagation();
    const p = ponto(e);
    arrasto.current = { tipo: "redim", id: r.id, x0: p.x, y0: p.y, orig: r };
    (e.target as Element).setPointerCapture(e.pointerId);
  }

  function tocarPlanta(e: React.PointerEvent, id: string) {
    e.stopPropagation();
    const p = ponto(e);
    const atual = posPlantas.get(id)!;
    arrasto.current = { tipo: "planta", id, dx: p.x - atual.x, dy: p.y - atual.y };
    (e.target as Element).setPointerCapture(e.pointerId);
  }

  function mover(e: React.PointerEvent) {
    const a = arrasto.current;
    if (!a) return;
    const p = ponto(e);
    if (a.tipo === "mover") {
      const dx = snap(p.x - a.x0);
      const dy = snap(p.y - a.y0);
      setFormas(a.orig.map((r) => (a.ids.includes(r.id) ? { ...r, x: r.x + dx, y: r.y + dy } : r)));
    } else if (a.tipo === "redim") {
      const w = Math.max(SNAP, snap(a.orig.w + p.x - a.x0));
      const h = Math.max(SNAP, snap(a.orig.h + p.y - a.y0));
      setFormas((fs) => fs.map((r) => (r.id === a.id ? { ...r, w, h } : r)));
    } else {
      setPosPlantas((m) => new Map(m).set(a.id, { x: Math.round(p.x - a.dx), y: Math.round(p.y - a.dy) }));
    }
  }

  function soltar() {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a) return;
    if (a.tipo === "planta") {
      const pos = posPlantas.get(a.id);
      if (pos) iniciar(async () => void (await posicionarPlanta(a.id, pos.x, pos.y)));
      return;
    }
    const antes = a.tipo === "mover" ? a.orig : formas.map((r) => (r.id === a.id ? a.orig : r));
    if (JSON.stringify(antes) !== JSON.stringify(formas)) {
      setHist((h) => [...h.slice(-30), antes]);
      setSujo(true);
    }
  }

  /** "120x60", "120 x 60", "1,2 x 0,6 m" → retângulo novo à direita do desenho. */
  function criarPorTexto() {
    const m = texto.trim().toLowerCase().replace(/,/g, ".").match(/^(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(m|cm)?$/);
    if (!m) return void toast.error('Escreva assim: 120x60 (em cm) ou 1,2x0,6 m');
    const f = m[3] === "m" ? 100 : 1;
    const w = Math.round(Number(m[1]) * f);
    const h = Math.round(Number(m[2]) * f);
    if (w < 5 || h < 5) return void toast.error("Mínimo 5 cm.");
    adicionar(w, h);
    setTexto("");
  }

  function adicionar(w = 60, h = 60) {
    const direita = formas.length ? Math.max(...formas.map((r) => r.x + r.w)) : 0;
    const r: Retangulo = { id: novoId(), x: direita, y: 0, w, h, grupo: novoId() };
    mudar([...formas, r]);
    setSel(new Set([r.id]));
  }

  const mesclar = () => {
    const ids = [...sel];
    if (ids.length < 2) return void toast("Selecione 2 ou mais retângulos (toque em “Selecionar vários”).");
    const g = formas.find((r) => r.id === ids[0])!.grupo;
    const grupos = new Set(formas.filter((r) => sel.has(r.id)).map((r) => r.grupo));
    mudar(formas.map((r) => (grupos.has(r.grupo) ? { ...r, grupo: g } : r)));
    toast.success("Mesclados: viraram uma área só.");
  };
  const separar = () => mudar(formas.map((r) => (sel.has(r.id) ? { ...r, grupo: novoId() } : r)));
  const apagar = () => {
    if (formas.length - sel.size < 1) return void toast.error("O desenho precisa de pelo menos 1 retângulo.");
    mudar(formas.filter((r) => !sel.has(r.id)));
    setSel(new Set());
  };
  const duplicar = () => {
    const novos = formas.filter((r) => sel.has(r.id)).map((r) => ({ ...r, id: novoId(), x: r.x + r.w + 10, grupo: novoId() }));
    mudar([...formas, ...novos]);
    setSel(new Set(novos.map((r) => r.id)));
  };
  const desfazer = () => {
    const ant = hist.at(-1);
    if (!ant) return;
    setHist((h) => h.slice(0, -1));
    setFormas(ant);
    setSujo(true);
  };
  const editar = (campo: "x" | "y" | "w" | "h", v: string) => {
    if (!um) return;
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || ((campo === "w" || campo === "h") && n < SNAP)) return;
    mudar(formas.map((r) => (r.id === um.id ? { ...r, [campo]: Math.round(n) } : r)));
  };
  const salvar = () =>
    iniciar(async () => {
      const r = await salvarFormas(ambienteId, formas);
      if ("erro" in r) return void toast.error(r.erro);
      setSujo(false);
      toast.success("Desenho salvo.");
    });

  const semLugar = plantas.filter((p) => !posPlantas.get(p.id));
  const btn = "inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs hover:bg-hover disabled:opacity-40";

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              criarPorTexto();
            }}
          >
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="ex.: 120x60"
              className="w-28 rounded-lg border border-line bg-bg px-2 py-1.5 text-xs outline-none focus:border-accent"
            />
            <button type="submit" className={btn}>
              <Plus size={13} /> Criar
            </button>
          </form>
          <button type="button" onClick={() => setMulti((v) => !v)} className={cn(btn, multi && "border-accent text-accent")}>
            Selecionar vários
          </button>
          <button type="button" onClick={mesclar} disabled={sel.size < 2} className={btn}>
            <Merge size={13} /> Mesclar
          </button>
          <button type="button" onClick={separar} disabled={!sel.size} className={btn}>
            <Split size={13} /> Separar
          </button>
          <button type="button" onClick={duplicar} disabled={!sel.size} className={btn}>
            <Copy size={13} /> Duplicar
          </button>
          <button type="button" onClick={apagar} disabled={!sel.size} className={cn(btn, "text-red-300")}>
            <Trash2 size={13} />
          </button>
          <button type="button" onClick={desfazer} disabled={!hist.length} className={btn} title="Desfazer">
            <Undo2 size={13} />
          </button>
          <button
            type="button"
            onClick={salvar}
            disabled={!sujo || pendente}
            className="ml-auto inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-40"
          >
            <Save size={13} /> {sujo ? "Salvar desenho" : "Salvo"}
          </button>
        </div>

        <svg
          ref={svg}
          viewBox={`${caixa.x} ${caixa.y} ${caixa.w} ${caixa.h}`}
          className="w-full touch-none select-none rounded-xl border border-line bg-[#0b0d10]"
          style={{ aspectRatio: `${caixa.w} / ${caixa.h}`, maxHeight: "70vh" }}
          onPointerMove={mover}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          onPointerDown={() => !multi && setSel(new Set())}
        >
          <defs>
            <pattern id="g10" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="0.5" />
            </pattern>
            <pattern id="g50" width="50" height="50" patternUnits="userSpaceOnUse">
              <rect width="50" height="50" fill="url(#g10)" />
              <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="0.8" />
            </pattern>
          </defs>
          <rect x={caixa.x} y={caixa.y} width={caixa.w} height={caixa.h} fill="url(#g50)" />

          {/* áreas (união por grupo, sem costura) */}
          {grupos.map((g) => (
            <g key={g.grupo}>
              {celulasUniao(g.rets).map((c, i) => (
                <rect key={i} x={c.x} y={c.y} width={c.w + 0.3} height={c.h + 0.3} fill={corDe.get(g.grupo)} fillOpacity={0.16} />
              ))}
              {contornoUniao(g.rets).map(([x1, y1, x2, y2], i) => (
                <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={corDe.get(g.grupo)} strokeWidth={Math.max(1.2, caixa.w / 400)} strokeLinecap="square" />
              ))}
            </g>
          ))}

          {/* retângulos (área de toque + medidas) */}
          {formas.map((r) => {
            const s = sel.has(r.id);
            return (
              <g key={r.id}>
                <rect
                  x={r.x}
                  y={r.y}
                  width={r.w}
                  height={r.h}
                  fill="transparent"
                  stroke={s ? "#fff" : "transparent"}
                  strokeDasharray={s ? `${caixa.w / 150} ${caixa.w / 200}` : undefined}
                  strokeWidth={caixa.w / 500}
                  className="cursor-move"
                  onPointerDown={(e) => tocarRet(e, r)}
                />
                <text x={r.x + r.w / 2} y={r.y + r.h / 2} fontSize={fonte} textAnchor="middle" dominantBaseline="middle" fill="rgba(255,255,255,0.55)" pointerEvents="none">
                  {r.w}×{r.h}
                </text>
                {s && sel.size === 1 && (
                  <rect
                    x={r.x + r.w - caixa.w / 80}
                    y={r.y + r.h - caixa.w / 80}
                    width={caixa.w / 40}
                    height={caixa.w / 40}
                    rx={caixa.w / 200}
                    fill="#fff"
                    className="cursor-nwse-resize"
                    onPointerDown={(e) => tocarAlca(e, r)}
                  />
                )}
              </g>
            );
          })}

          {/* área de cada grupo */}
          {grupos.map((g) => {
            const x = Math.min(...g.rets.map((r) => r.x));
            const y = Math.min(...g.rets.map((r) => r.y));
            return (
              <text key={g.grupo} x={x + 4} y={y - fonte * 0.5} fontSize={fonte * 1.1} fill={corDe.get(g.grupo)} fontWeight={700} pointerEvents="none">
                {formatArea(g.cm2)}
              </text>
            );
          })}

          {/* vasos */}
          {plantas.map((p) => {
            const pos = posPlantas.get(p.id);
            if (!pos) return null;
            const d = diametroVaso(p.vaso_litros);
            return (
              <g key={p.id} onPointerDown={(e) => tocarPlanta(e, p.id)} className="cursor-grab">
                <circle cx={pos.x} cy={pos.y} r={d / 2} fill="#14532d" stroke="#4ade80" strokeWidth={caixa.w / 400} />
                <text x={pos.x} y={pos.y + d / 2 + fonte} fontSize={fonte * 0.9} textAnchor="middle" fill="#bbf7d0" pointerEvents="none">
                  {p.nome}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="text-[11px] text-faint">
          Arraste para mover (encaixa de 5 em 5 cm) · alça branca no canto redimensiona · medidas em cm · grade fina = 10 cm, grossa = 50 cm.
        </p>
      </div>

      <aside className="space-y-3">
        <section className="rounded-xl border border-line bg-card p-3 text-sm">
          <div className="text-[11px] text-faint">Área total</div>
          <div className="text-2xl font-bold tabular-nums">{formatArea(total)}</div>
          {alturaCm && <div className="text-xs text-muted">Volume: {((total * alturaCm) / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} m³</div>}
          {luzWatts && total > 0 && <div className="text-xs text-muted">Luz: {Math.round(luzWatts / (total / 10000))} W/m²</div>}
          {grupos.length > 1 && (
            <ul className="mt-2 space-y-0.5 text-xs">
              {grupos.map((g, i) => (
                <li key={g.grupo} className="flex justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{ background: corDe.get(g.grupo) }} /> Área {i + 1} ({g.rets.length})
                  </span>
                  <span className="tabular-nums">{formatArea(g.cm2)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {um && (
          <section className="space-y-2 rounded-xl border border-line bg-card p-3 text-sm">
            <div className="text-xs font-medium">Retângulo selecionado (cm)</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["w", "Largura"],
                  ["h", "Comprimento"],
                  ["x", "Posição X"],
                  ["y", "Posição Y"],
                ] as const
              ).map(([k, rot]) => (
                <label key={`${um.id}-${k}`} className="space-y-0.5">
                  <span className="text-[11px] text-muted">{rot}</span>
                  <input
                    defaultValue={um[k]}
                    inputMode="decimal"
                    onBlur={(e) => editar(k, e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && editar(k, (e.target as HTMLInputElement).value)}
                    className="w-full rounded-md border border-line bg-bg px-2 py-1 text-sm"
                  />
                </label>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-2 rounded-xl border border-line bg-card p-3 text-sm">
          <div className="text-xs font-medium">Vasos</div>
          {plantas.length === 0 ? (
            <p className="text-xs text-muted">Nenhuma planta neste ambiente.</p>
          ) : semLugar.length === 0 ? (
            <p className="text-xs text-muted">Todos no desenho. Arraste para mudar de lugar.</p>
          ) : (
            <ul className="space-y-1">
              {semLugar.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">{p.nome}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const x = Math.round(caixa.x + caixa.w / 2);
                      const y = Math.round(caixa.y + caixa.h / 2);
                      setPosPlantas((m) => new Map(m).set(p.id, { x, y }));
                      iniciar(async () => void (await posicionarPlanta(p.id, x, y)));
                    }}
                    className="rounded-md border border-line px-2 py-0.5 text-[11px]"
                  >
                    Pôr no desenho
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
