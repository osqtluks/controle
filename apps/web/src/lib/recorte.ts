/**
 * Remove o fundo de uma foto NO NAVEGADOR (a foto não sai do aparelho), com o modelo ormbg
 * ("open remove background model", licença Apache-2.0, base ISNet). Versão compacta de ~44 MB,
 * baixada só na primeira vez (o navegador guarda). Roda no processador (WASM), que funciona em
 * qualquer aparelho. (O BiRefNet foi testado antes: na placa de vídeo passa do limite do hardware
 * de muitas máquinas e no processador estoura a memória do navegador.)
 */

const MODELO = "onnx-community/ormbg-ONNX";

type Progresso = (p: { etapa: "baixando" | "processando"; pct?: number }) => void;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tipos do transformers.js são carregados sob demanda
let carregado: Promise<{ segmentar: any; RawImage: any }> | null = null;

function carregar(progresso: Progresso) {
  carregado ??= (async () => {
    const tf = await import("@huggingface/transformers");
    tf.env.allowLocalModels = false;
    const arquivos = new Map<string, { carregado: number; total: number }>();
    const segmentar = await tf.pipeline("background-removal", MODELO, {
      device: "wasm",
      dtype: "q8",
      progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status === "progress" && p.file && p.total) {
          arquivos.set(p.file, { carregado: p.loaded ?? 0, total: p.total });
          let c = 0;
          let t = 0;
          for (const a of arquivos.values()) {
            c += a.carregado;
            t += a.total;
          }
          progresso({ etapa: "baixando", pct: Math.round((c / t) * 100) });
        }
      },
    });
    return { segmentar, RawImage: tf.RawImage };
  })();
  carregado.catch(() => {
    carregado = null; // deixa tentar de novo
  });
  return carregado;
}

/** Devolve a imagem sem fundo (WebP ou PNG com transparência), recortada no objeto, lado maior ≤ 1024 px. */
export async function removerFundo(arquivo: Blob, progresso: Progresso): Promise<Blob> {
  const { segmentar, RawImage } = await carregar(progresso);
  progresso({ etapa: "processando" });
  const entrada = await RawImage.fromBlob(arquivo);
  const r = await segmentar(entrada);
  const saida = Array.isArray(r) ? r[0] : r; // uma foto: vem a imagem direto; várias: vem lista
  // A saída é a foto em RGBA (fundo com alfa 0), do mesmo tamanho da original.
  const w: number = saida.width;
  const h: number = saida.height;
  const canais: number = saida.channels;
  const dados: Uint8ClampedArray | Uint8Array = saida.data;

  const tela = document.createElement("canvas");
  tela.width = w;
  tela.height = h;
  const ctx = tela.getContext("2d")!;
  const px = ctx.createImageData(w, h);
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let i = 0; i < w * h; i++) {
    const o = i * canais;
    px.data[i * 4] = dados[o]!;
    px.data[i * 4 + 1] = dados[o + 1]!;
    px.data[i * 4 + 2] = dados[o + 2]!;
    const a = canais === 4 ? dados[o + 3]! : 255;
    px.data[i * 4 + 3] = a;
    if (a > 12) {
      const x = i % w;
      const y = (i / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) throw new Error("Não achei nenhum objeto na foto.");
  ctx.putImageData(px, 0, 0);

  // Recorta no objeto (com uma folga) e reduz.
  const folga = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04);
  const cx = Math.max(0, x0 - folga);
  const cy = Math.max(0, y0 - folga);
  const cw = Math.min(w, x1 + folga + 1) - cx;
  const ch = Math.min(h, y1 + folga + 1) - cy;
  const escala = Math.min(1, 1024 / Math.max(cw, ch));
  const final = document.createElement("canvas");
  final.width = Math.round(cw * escala);
  final.height = Math.round(ch * escala);
  final.getContext("2d")!.drawImage(tela, cx, cy, cw, ch, 0, 0, final.width, final.height);

  const webp = await new Promise<Blob | null>((ok) => final.toBlob(ok, "image/webp", 0.92));
  if (webp && webp.type === "image/webp") return webp;
  const png = await new Promise<Blob | null>((ok) => final.toBlob(ok, "image/png"));
  if (!png) throw new Error("Não consegui gerar a imagem.");
  return png;
}
