/**
 * 作业本田字格只取课文插图。PDF 在服务端去掉文字和批注，缩成小图，不把原页、
 * 分块或词表交给孩子端。没有人工图框的旧册，只取正文页上成片的彩色插画。
 */
import { pathToFileURL } from 'node:url';
import type { Canvas } from '@napi-rs/canvas';
import type { PermilleBox } from '../schema/regions.ts';
import { bookFile, loadPdfjs } from './textbook-pdf.ts';

export interface Illustration {
  page: number;
  box: PermilleBox;
  automatic?: boolean;
}

type Rect = [number, number, number, number];

/** 旧书常把插图和整页底色存成同一张图。按有颜色的横带去掉页眉、小图标和大片空白。 */
function colorBand(canvas: Canvas, [left, top, right, bottom]: Rect): Rect | null {
  const width = right - left, height = bottom - top;
  const pixels = canvas.getContext('2d').getImageData(left, top, width, height).data;
  let band: Rect = [width, 0, 0, 0], count = 0, best = 0, result: Rect | null = null;
  for (let y = 0; y < height; y++) {
    let start = width, end = 0, color = 0;
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x), r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const min = Math.min(r, g, b);
      if (min > 215 || Math.max(r, g, b) - min < 32) continue;
      start = Math.min(start, x);
      end = x + 1;
      color++;
    }
    if (color < width * 0.025) continue;
    if (!count || y - band[3] > height * 0.025) {
      band = [start, y, end, y + 1];
      count = 0;
    }
    band = [Math.min(start, band[0]), band[1], Math.max(end, band[2]), y + 1];
    count += color;
    if (count > best) { best = count; result = band; }
  }
  if (!result || best < width * height * 0.018) return null;
  const [l, t, r, b] = result;
  if (r - l < width * 0.2 || b - t < height * 0.1 || (r - l) * (b - t) > width * height * 0.7) return null;
  const pad = Math.round(width * 0.02);
  return [Math.max(left, left + l - pad), Math.max(top, top + t - pad), Math.min(right, left + r + pad), Math.min(bottom, top + b + pad)];
}

export async function textbookIllustration(dir: string, file: string, art: Illustration): Promise<Buffer | null> {
  const path = await bookFile(dir, file);
  if (!path) return null;
  const { createCanvas } = await import('@napi-rs/canvas');
  const lib = await loadPdfjs();
  const task = lib.getDocument({ url: pathToFileURL(path).href, disableFontFace: true, verbosity: 0,
    disableAutoFetch: true, disableStream: true, maxImageSize: 16_000_000 });
  try {
    const page = await (await task.promise).getPage(art.page);
    // 无文字层的扫描页没有可靠办法把印刷字和图分开，只有明确标过的图框可用。
    if (art.automatic && !(await page.getTextContent()).items.some(item => 'str' in item && /\p{Script=Han}/u.test(item.str))) return null;
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(720 / size.width, 1080 / size.height) });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const { showText, showSpacedText, nextLineShowText, nextLineSetSpacingShowText } = lib.OPS;
    const text = new Set<number>([showText, showSpacedText, nextLineShowText, nextLineSetSpacingShowText]);
    await page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport, annotationMode: 0, background: '#fff',
      operationsFilter: (i, ops) => !text.has(ops.fnArray[i]) }).promise;
    const area = art.box.map((v, i) => Math.round(v * (i % 2 ? canvas.height : canvas.width) / 1000)) as Rect;
    const crop = art.automatic ? colorBand(canvas, area) : area;
    if (!crop) return null;
    const [x, y, r, b] = crop, w = r - x, h = b - y;
    if (w < 12 || h < 12) return null;
    const scale = Math.min(1, 480 / w, 300 / h);
    const out = createCanvas(Math.round(w * scale), Math.round(h * scale));
    out.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, out.width, out.height);
    return out.encode('jpeg', 88);
  } finally { await task.destroy(); }
}
