/**
 * 浏览器里的 pdf.js:怎么装、怎么开一本课本(舞台 book.tsx 铺课本用),和首页课本的封面、内页。
 * 也是舞台包的第二个入口 dist/stage/cover.js(scripts/build-stage.mjs):孩子端首页(家长端首页里的预览也是这个页面)
 * 用它画封面和停下来的 PDF 原页,不开整个舞台(不带 React、excalidraw)。
 * 服务端画不了:只读文字层,课本第 1 页是几张图、几百条路径和字拼起来的(2026-11-24 看过人教版语文、数学二上),抠不出一张现成的图。
 * pdf.js 不打进来:build:stage 原样拷到 dist/stage/pdf/,用到才 import。
 */
import type * as Pdfjs from 'pdfjs-dist';
import { bookPageHeight } from '../../chalk/kit/book-size.ts';

export type Lib = typeof Pdfjs;
export const PDF_BASE = '/stage/pdf/';
/** 课本 PDF 的地址(Range 由服务端的 sendFile 管) */
const bookPdfUrl = (book: string): string => `/api/kid/textbook/pdf?b=${encodeURIComponent(book)}`;

let libP: Promise<Lib> | null = null;
/** pdf.js:用到才取 */
export function loadLib(): Promise<Lib> {
  libP ??= (async () => {
    const url = `${PDF_BASE}pdf.min.mjs`;
    const lib = (await import(/* @vite-ignore */ url)) as Lib;
    lib.GlobalWorkerOptions.workerSrc = `${PDF_BASE}pdf.worker.min.mjs`;
    return lib;
  })();
  libP.catch(() => { libP = null; });
  return libP;
}

/** 开一本 PDF 的那一趟(关掉它 = 关掉这本):分段取,只拉要画的那几页 */
async function pdfTask(url: string, signal?: AbortSignal): Promise<Pdfjs.PDFDocumentLoadingTask> {
  const lib = await loadLib();
  signal?.throwIfAborted();
  const task = lib.getDocument({ url, cMapUrl: `${PDF_BASE}cmaps/`, cMapPacked: true, standardFontDataUrl: `${PDF_BASE}standard_fonts/`, wasmUrl: `${PDF_BASE}wasm/`, rangeChunkSize: 1 << 16, disableAutoFetch: true, disableStream: true });
  // 分段加载途中退课也要关掉请求和 Worker，不能等文档就绪再取 loadingTask。
  signal?.addEventListener('abort', () => { void task.destroy().catch(() => {}); }, { once: true });
  return task;
}

/** 开一本 PDF(舞台开着就一直留着) */
export async function openPdf(url: string, signal?: AbortSignal): Promise<Pdfjs.PDFDocumentProxy> {
  return (await pdfTask(url, signal)).promise;
}

/** 封面的长边(首页的卡一两百像素宽,按 2 倍屏;服务端收的上限在 src/memory/textbook-cover.ts) */
const COVER_SIDE = 480;

// 横版的第 1 页可能是封底连着封面（广东版科学二上），只有画封面时才取右半边。
async function renderPage(book: string, n: number, side: number, cover: boolean, cut = 0): Promise<string | null> {
  let task: Pdfjs.PDFDocumentLoadingTask | null = null;
  try {
    task = await pdfTask(bookPdfUrl(book));
    const doc = await task.promise;
    const page = await doc.getPage(n);
    const vp0 = page.getViewport({ scale: 1 });
    const spread = cover && vp0.width > vp0.height * 1.2;
    const w0 = spread ? vp0.width / 2 : vp0.width;
    // 和课堂画布一样，按这一册的 cut 截短画布，PDF 仍从页顶按原比例画。
    const h0 = bookPageHeight(vp0.width, vp0.height, cut);
    const scale = side / Math.max(w0, h0);
    const vp = page.getViewport({ scale, ...(spread ? { offsetX: -vp0.width / 2 * scale } : {}) });
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w0 * scale));
    cv.height = Math.max(1, Math.round(h0 * scale));
    await page.render({ canvas: cv, viewport: vp, background: '#ffffff', annotationMode: 0 }).promise;
    return cover ? cv.toDataURL('image/jpeg', 0.82) : cv.toDataURL('image/png');
  } catch {
    return null;
  } finally {
    void task?.destroy().catch(() => {});
  }
}

/** 第 1 页的封面，交给服务端缓存。 */
export function bookCover(book: string, side = COVER_SIDE): Promise<string | null> {
  return renderPage(book, 1, side, true);
}

/** 一张画布最多这么多像素。平板转成横的，一页就有 2360 像素宽 */
const PAINT_PIXELS = 6_000_000;
/**
 * 整册开着，一页一页画(改「学到这儿」的那一页，src/ui/kid/learned.ts)。
 * paint 当场回一张画布，done 是画完没有，cancel 停下画了一半的；close 关掉这一册。
 */
export async function bookPainter(book: string, cut: number) {
  const task = await pdfTask(bookPdfUrl(book));
  const doc = await task.promise;
  const paint = (n: number, width: number) => {
    const canvas = document.createElement('canvas');
    let stop = false, work: Pdfjs.RenderTask | null = null;
    const done = (async () => {
      const page = await doc.getPage(n), vp0 = page.getViewport({ scale: 1 });
      const h0 = bookPageHeight(vp0.width, vp0.height, cut);
      const scale = Math.min(width / vp0.width, Math.sqrt(PAINT_PIXELS / (vp0.width * h0)));
      if (stop) return false;
      canvas.width = Math.round(vp0.width * scale);
      canvas.height = Math.round(h0 * scale);
      work = page.render({ canvas, viewport: page.getViewport({ scale }), background: '#ffffff', annotationMode: 0 });
      await work.promise;
      return true;
    })().catch(() => false);
    return { canvas, done, cancel: () => { stop = true; work?.cancel(); } };
  };
  return { paint, close: () => { void task.destroy().catch(() => {}); } };
}

/** 首页最大的书卡高 325 CSS 像素。整页按长边 1024 像素画，保留三倍屏上的小字。 */
const pages = new Map<string, Promise<string | null>>();
export function bookPage(book: string, n: number, revision: string, cut = 0): Promise<string | null> {
  const key = JSON.stringify([book, n, revision, cut]);
  const had = pages.get(key);
  if (had) return had;
  const image = renderPage(book, n, 1024, false, cut);
  if (pages.size >= 8) pages.delete(pages.keys().next().value!);
  pages.set(key, image);
  void image.then((src) => { if (!src && pages.get(key) === image) pages.delete(key); });
  return image;
}
