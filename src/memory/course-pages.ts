/**
 * 课件原件只在本机打开。家长预览、孩子舞台和认字共用逐页缓存，权限由各自入口在取图前后核对。
 * 同一份 PDF 的请求串行复用文档，目录滑过时不用为每张图重新解析字体。闲置后释放文档。
 */
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { CourseSheet } from '../schema/courseware.ts';
import type { Box } from '../schema/lesson.ts';
import { loadPdfjs } from './textbook-pdf.ts';

export interface CourseSource {
  files: string[];
  kind: 'pdf' | 'images';
  cache: string;
}

const documents = new Map<string, { doc: Promise<PDFDocumentProxy>; close: () => Promise<void>; tail: Promise<void>; timer?: NodeJS.Timeout }>();
async function withPdf<T>(source: CourseSource, use: (doc: PDFDocumentProxy) => Promise<T>): Promise<T> {
  const file = source.files[0];
  const key = source.cache;
  const lib = await loadPdfjs();
  let entry = documents.get(key);
  if (!entry) {
    const task = lib.getDocument({ url: pathToFileURL(file).href, disableFontFace: true, verbosity: 0,
      disableAutoFetch: true, disableStream: true, stopAtErrors: false });
    entry = { doc: task.promise, close: () => task.destroy(), tail: Promise.resolve() };
    documents.set(key, entry);
    void task.promise.catch(() => { documents.delete(key); });
  }
  clearTimeout(entry.timer);
  const current = entry;
  const next = current.tail.then(async () => use(await current.doc));
  const tail = next.then(() => {}, () => {});
  current.tail = tail;
  try { return await next; }
  finally {
    if (current.tail === tail && documents.get(key) === current) {
      current.timer = setTimeout(() => {
        documents.delete(key);
        void current.close().catch(() => {});
      }, 8000).unref();
    }
  }
}

async function cached(path: string, make: () => Promise<Buffer>) {
  const tmp = path + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(tmp, await make());
    await rename(tmp, path);
  } finally { await rm(tmp, { force: true }); }
}

export async function courseSizes(source: CourseSource): Promise<CourseSheet[]> {
  const path = join(source.cache, 'sizes.json');
  const saved = await readFile(path, 'utf8').catch(() => '');
  if (saved) {
    try { return JSON.parse(saved); } catch { /* 缓存可重建 */ }
  }
  await mkdir(source.cache, { recursive: true });
  const sizes: CourseSheet[] = [];
  if (source.kind === 'pdf') {
    await withPdf(source, async doc => {
      if (doc.numPages > 20000) throw new Error('页数过多');
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n);
        const { width, height } = page.getViewport({ scale: 1 });
        sizes.push({ n, w: width, h: height });
        page.cleanup();
      }
    });
  } else {
    const { loadImage } = await import('@napi-rs/canvas');
    for (const file of source.files) {
      const image = await loadImage(await readFile(file));
      sizes.push({ n: sizes.length + 1, w: image.width, h: image.height });
    }
  }
  if (!sizes.length || sizes.some(s => !(s.w > 0 && s.h > 0))) throw new Error('课件里没有可读的页');
  await cached(path, async () => Buffer.from(JSON.stringify(sizes)));
  return sizes;
}

const rendering = new Map<string, Promise<string>>();
export async function courseImage(source: CourseSource, n: number, thumb: boolean): Promise<string> {
  const file = join(source.cache, (thumb ? 'thumb-' : 'page-') + n + '.jpg');
  if ((await stat(file).catch(() => null))?.isFile()) return file;
  const pending = rendering.get(file);
  if (pending) return pending;
  const job = (async () => {
    const { createCanvas, loadImage } = await import('@napi-rs/canvas');
    const size = (w: number, h: number) => Math.min((thumb ? 360 : 2000) / w, (thumb ? 500 : 3200) / h);
    await mkdir(source.cache, { recursive: true });
    await cached(file, async () => {
      if (source.kind === 'pdf') return withPdf(source, async doc => {
        const page = await doc.getPage(n);
        try {
          const { width, height } = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: size(width, height) });
          const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
          await page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport, background: '#fff' }).promise;
          return await canvas.encode('jpeg', thumb ? 82 : 92);
        } finally { page.cleanup(); }
      });
      const img = await loadImage(await readFile(source.files[n - 1]));
      const scale = Math.min(1, size(img.width, img.height));
      const canvas = createCanvas(Math.ceil(img.width * scale), Math.ceil(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return await canvas.encode('jpeg', thumb ? 82 : 92);
    });
    return file;
  })();
  rendering.set(file, job);
  try { return await job; } finally { rendering.delete(file); }
}

/** 文本框和照片认字统一成整页千分比。按页读取，不建立教材的整册索引。 */
async function textLines(page: PDFPageProxy) {
  const viewport = page.getViewport({ scale: 1 });
  const x = (v: number) => v * 1000 / viewport.width;
  const y = (v: number) => v * 1000 / viewport.height;
  const lines: { text: string; box: Box }[] = [];
  for (const item of (await page.getTextContent()).items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const [a, b, c, d, left, base] = item.transform;
    const len = Math.hypot(a, b) || 1;
    const pts = [[0, 0], [c, d], [a, b].map(v => v * item.width / len), [c + a * item.width / len, d + b * item.width / len]]
      .map(([dx, dy]) => viewport.convertToViewportPoint(left + dx, base + dy));
    const xs = pts.map(p => x(p[0])), ys = pts.map(p => y(p[1]));
    lines.push({ text: item.str, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  }
  return lines;
}

export async function courseLines(source: CourseSource, n: number) {
  if (source.kind !== 'pdf') return [];
  return withPdf(source, async doc => {
    const page = await doc.getPage(n);
    try { return await textLines(page); } finally { page.cleanup(); }
  });
}
