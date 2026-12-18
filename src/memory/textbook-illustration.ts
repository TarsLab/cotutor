/**
 * 作业本田字格按已核对的正文图框裁图。服务端先去掉 PDF 文字和批注，只把缩略图交给孩子端。
 */
import { pathToFileURL } from 'node:url';
import type { PermilleBox } from '../schema/regions.ts';
import { bookFile, loadPdfjs } from './textbook-pdf.ts';

export interface Illustration {
  page: number;
  box: PermilleBox;
}

type Rect = [number, number, number, number];

export async function textbookIllustration(dir: string, file: string, art: Illustration): Promise<Buffer | null> {
  const path = await bookFile(dir, file);
  if (!path) return null;
  const { createCanvas } = await import('@napi-rs/canvas');
  const lib = await loadPdfjs();
  const task = lib.getDocument({ url: pathToFileURL(path).href, disableFontFace: true, verbosity: 0,
    disableAutoFetch: true, disableStream: true, maxImageSize: 16_000_000 });
  try {
    const page = await (await task.promise).getPage(art.page);
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(720 / size.width, 1080 / size.height) });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const { showText, showSpacedText, nextLineShowText, nextLineSetSpacingShowText } = lib.OPS;
    const text = new Set<number>([showText, showSpacedText, nextLineShowText, nextLineSetSpacingShowText]);
    await page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport, annotationMode: 0, background: '#fff',
      operationsFilter: (i, ops) => !text.has(ops.fnArray[i]) }).promise;
    const [x, y, r, b] = art.box.map((v, i) => Math.round(v * (i % 2 ? canvas.height : canvas.width) / 1000)) as Rect;
    const w = r - x, h = b - y;
    if (w < 12 || h < 12) return null;
    const scale = Math.min(1, 480 / w, 300 / h);
    const out = createCanvas(Math.round(w * scale), Math.round(h * scale));
    out.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, out.width, out.height);
    return out.encode('jpeg', 88);
  } finally { await task.destroy(); }
}
