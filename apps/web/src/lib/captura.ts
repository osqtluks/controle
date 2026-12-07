/**
 * Foto de um elemento inteiro (mesmo maior que a tela), que funciona no celular.
 * - iPhone/iPad: canvas acima de ~16,7 milhões de pixels sai VAZIO (arquivo de 0 bytes). Aqui a nitidez
 *   (pixelRatio) é reduzida até caber; no PC continua 2x.
 * - Safari: a primeira captura às vezes sai sem as fotos (ainda não carregadas no clone); faz uma de aquecimento.
 * - Confere o resultado: imagem vazia vira erro claro, nunca arquivo quebrado.
 */
import { carregar } from "./carregar";

const AREA_MAX = 16_000_000; // abaixo do limite do iOS (4096 × 4096 = 16.777.216)
const LADO_MAX = 16_000; // Chrome/Android aceitam até ~32k, mas a memória do celular não

const ehSafari = () => typeof navigator !== "undefined" && /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);

export async function capturarElemento(
  el: HTMLElement,
  opcoes: { backgroundColor?: string; filter?: (n: HTMLElement) => boolean; style?: Partial<CSSStyleDeclaration> },
): Promise<HTMLCanvasElement> {
  const { toCanvas } = await carregar(() => import("html-to-image"));
  const w = Math.max(1, el.scrollWidth);
  const h = Math.max(1, el.scrollHeight);
  const pixelRatio = Math.max(0.5, Math.min(2, Math.sqrt(AREA_MAX / (w * h)), LADO_MAX / w, LADO_MAX / h));
  const op = { ...opcoes, pixelRatio, cacheBust: true, width: w, height: h };
  if (ehSafari()) await toCanvas(el, op).catch(() => null);
  const canvas = await toCanvas(el, op);
  if (!canvas.width || !canvas.height) throw new Error("A imagem saiu vazia. O cardápio está grande demais para este aparelho: filtre menos itens e tente de novo.");
  return canvas;
}

/** Canvas → arquivo; nunca devolve arquivo vazio. */
export async function canvasParaBlob(canvas: HTMLCanvasElement, tipo: "image/png" | "image/jpeg", qualidade?: number): Promise<Blob> {
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, tipo, qualidade));
  if (!blob || blob.size === 0) throw new Error("A imagem saiu vazia (memória do aparelho). Filtre menos itens e tente de novo.");
  return blob;
}
