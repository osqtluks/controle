import { areasPorGrupo, celulasUniao, contornoUniao, type Retangulo } from "@ct/core";

const CORES = ["#34d399", "#60a5fa", "#f59e0b", "#a78bfa", "#f472b6", "#22d3ee"];

/** Miniatura do desenho do ambiente (só para ver; editar é na página do ambiente). */
export function MiniAmbiente({ formas, plantas = [] }: { formas: Retangulo[]; plantas?: { x: number; y: number }[] }) {
  if (!formas.length) return null;
  const xs = formas.flatMap((r) => [r.x, r.x + r.w]);
  const ys = formas.flatMap((r) => [r.y, r.y + r.h]);
  const x0 = Math.min(...xs) - 10;
  const y0 = Math.min(...ys) - 10;
  const w = Math.max(...xs) - x0 + 10;
  const h = Math.max(...ys) - y0 + 10;
  return (
    <svg viewBox={`${x0} ${y0} ${w} ${h}`} className="h-24 w-full" preserveAspectRatio="xMidYMid meet">
      {areasPorGrupo(formas).map((g, i) => (
        <g key={g.grupo}>
          {celulasUniao(g.rets).map((c, k) => (
            <rect key={k} x={c.x} y={c.y} width={c.w + 0.3} height={c.h + 0.3} fill={CORES[i % CORES.length]} fillOpacity={0.18} />
          ))}
          {contornoUniao(g.rets).map(([a, b, c, d], k) => (
            <line key={k} x1={a} y1={b} x2={c} y2={d} stroke={CORES[i % CORES.length]} strokeWidth={Math.max(1.5, w / 120)} />
          ))}
        </g>
      ))}
      {plantas.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={Math.max(6, w / 30)} fill="#4ade80" />
      ))}
    </svg>
  );
}
