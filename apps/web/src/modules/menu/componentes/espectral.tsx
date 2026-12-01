"use client";

import { useEffect, useRef } from "react";

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vida: number;
  max: number;
  cor: string;
}

/**
 * Efeito "espectral": bolinhas brilhantes que nascem na borda do card, se afastam e somem.
 * É um <canvas> por cima do card (não bloqueia cliques). Na imagem/PDF sai o quadro do momento (estático).
 * Respeita "reduzir movimento" do sistema (mostra um quadro parado).
 */
export function Espectral({ cores, sobra = 28 }: { cores: string[]; sobra?: number }) {
  const chave = cores.join(",");
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const contexto = canvas.getContext("2d");
    if (!contexto) return;
    const ctx: CanvasRenderingContext2D = contexto;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    const ajustar = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ajustar();
    // Mudar o tamanho apaga o canvas: no modo parado, redesenha o quadro.
    const obs = new ResizeObserver(() => {
      ajustar();
      if (parado) quadro();
    });
    obs.observe(canvas);

    const lista = chave.split(",");
    const ps: Particula[] = [];
    function nascer(): Particula {
      // Nasce num ponto da borda do card (o card ocupa o meio do canvas, com "sobra" em volta).
      const iw = w - 2 * sobra;
      const ih = h - 2 * sobra;
      const lado = Math.random() * (2 * iw + 2 * ih);
      let x: number;
      let y: number;
      let nx: number;
      let ny: number;
      if (lado < iw) [x, y, nx, ny] = [sobra + lado, sobra, 0, -1];
      else if (lado < iw + ih) [x, y, nx, ny] = [sobra + iw, sobra + lado - iw, 1, 0];
      else if (lado < 2 * iw + ih) [x, y, nx, ny] = [sobra + lado - iw - ih, sobra + ih, 0, 1];
      else [x, y, nx, ny] = [sobra, sobra + lado - 2 * iw - ih, -1, 0];
      const vel = 0.15 + Math.random() * 0.45;
      const max = 70 + Math.random() * 90;
      return { x, y, vx: nx * vel + (Math.random() - 0.5) * 0.3, vy: ny * vel - 0.25 - Math.random() * 0.25, r: 0.8 + Math.random() * 2.2, vida: 0, max, cor: lista[Math.floor(Math.random() * lista.length)]! };
    }
    const quantas = () => Math.max(18, Math.round((w + h) / 14));
    for (let i = 0; i < quantas(); i++) {
      const p = nascer();
      p.vida = Math.random() * p.max; // começa já "povoado"
      ps.push(p);
    }

    let raf = 0;
    function quadro() {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i]!;
        p.vida++;
        p.x += p.vx;
        p.y += p.vy;
        if (p.vida >= p.max) ps[i] = nascer();
        const t = p.vida / p.max;
        const alfa = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85; // acende rápido, some devagar
        const raio = p.r * (1 + t * 1.5);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, raio * 4);
        g.addColorStop(0, "rgba(255,255,255," + (0.9 * alfa).toFixed(3) + ")");
        g.addColorStop(0.25, hexA(p.cor, 0.85 * alfa));
        g.addColorStop(1, hexA(p.cor, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, raio * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      if (!parado) raf = requestAnimationFrame(quadro);
    }
    if (parado) for (let i = 0; i < 40; i++) quadro(); // quadro parado já "espalhado"
    else quadro();
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
    };
  }, [chave, sobra]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute" style={{ inset: -sobra, width: `calc(100% + ${2 * sobra}px)`, height: `calc(100% + ${2 * sobra}px)` }} />;
}

function hexA(h: string, a: number) {
  const n = parseInt(h.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, a).toFixed(3)})`;
}
