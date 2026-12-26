/**
 * 课本 PDF:vault 的 `教材/` 下家长放的教材 PDF(从国家中小学智慧教育平台这类网站下的,个人学习用)。
 * 这里只读:列出这位老师学科的册子、挑这学期的那一册、读 PDF 的文字层做成索引(textbook-index.ts)存进 `.cotutor/textbooks/<指纹>.json`。
 * 索引能重新生成(不进备份);PDF 换了(指纹变了)就重做。整本 126 页读一遍约 2 秒,只在第一次用到时读。
 *
 * pdf.js 不是运行时依赖(装 cotutor 不多带 35 MB):打包时把它的几个压缩文件拷进 dist/stage/pdf/(scripts/build-stage.mjs),
 * 服务端和舞台用同一份;仓库里直跑时退回 node_modules 里的 pdfjs-dist(devDependencies)。
 */
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BOOK_INDEX_VERSION, type BookIndex, type PdfItem, type PdfPage } from '../schema/index.ts';
import { activeZoneDir, indexGeneration, installedZonesDir, retainGuideGeneration, vaultZonesDir } from './textbook-disk.ts';
import { opsCells } from './textbook-cells.ts';
import { buildBookIndex, layoutOf } from './textbook-index.ts';

/** 册子的文件名:不带路径分隔、不以点开头、是 .pdf */
export const SAFE = /^[^/\\.][^/\\]{0,160}\.pdf$/i;

export const sourceName = (s: string): boolean => /^[^./\\\p{Cc}][^/\\\p{Cc}]*\.pdf$/iu.test(s);

/** 顶层的教材文件。以前手工链接进来的 PDF 也可以照常铺页。 */
export async function textbookFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch((e: NodeJS.ErrnoException) => { if (e.code === 'ENOENT') return []; throw e; });
  const files = [];
  for (const e of entries) {
    if (!sourceName(e.name)) continue;
    if (e.isFile() || (e.isSymbolicLink() && (await stat(join(dir, e.name)).catch(() => null))?.isFile())) files.push(e.name);
  }
  return files.sort();
}

/** 教材目录下的 PDF;subject 给了就只要文件名里带这个学科的(「语文二年级上册-人教统编版.pdf」) */
export async function listBooks(dir: string, subject: string | null): Promise<string[]> {
  return (await textbookFiles(dir)).filter((n) => SAFE.test(n) && (!subject || n.includes(subject)));
}

/** 挑课本的月份约定：2–7 月用下册，其余用上册。 */
export const bookHalf = (now: Date): '上册' | '下册' => now.getMonth() + 1 >= 2 && now.getMonth() + 1 <= 7 ? '下册' : '上册';

/** 文件名没写本学期的上下册、或只有一册，取第一册。 */
export function pickBook(names: readonly string[], now: Date, preferred?: string): string | null {
  if (!names.length) return null;
  const chosen = preferred && names.find((n) => n.replace(/\.pdf$/i, '') === preferred.replace(/\.pdf$/i, ''));
  if (chosen) return chosen;
  const half = bookHalf(now);
  return names.find((n) => n.includes(half)) ?? names[0];
}

/** 一册的文件路径;名字不对、不在 = null */
export async function bookFile(dir: string, name: string): Promise<string | null> {
  if (!SAFE.test(name)) return null;
  const p = join(dir, name);
  return (await stat(p).catch(() => null))?.isFile() ? p : null;
}

type Pdfjs = typeof import('pdfjs-dist');
let pdfjs: Promise<Pdfjs> | null = null;

/** pdf.js:先找打包好的(dist/stage/pdf/;npm 包里这个文件在 dist/memory/,仓库里在 src/memory/),没有再找 node_modules */
export function loadPdfjs(): Promise<Pdfjs> {
  pdfjs ??= (async () => {
    // 载入时 pdf.js 想给画图补 DOMMatrix、Path2D(要 @napi-rs/canvas),打几行 Warning:只取文字用不上,别混进服务的日志
    const log = console.log, warn = console.warn;
    const quiet = (f: typeof console.log) => (...a: unknown[]) => { if (!(typeof a[0] === 'string' && a[0].startsWith('Warning: Cannot'))) f(...a); };
    console.log = quiet(log); console.warn = quiet(warn);
    try {
      for (const rel of ['../stage/pdf/', '../../dist/stage/pdf/']) {
        const dir = new URL(rel, import.meta.url);
        if (!existsSync(fileURLToPath(new URL('pdf.min.mjs', dir)))) continue;
        const lib = (await import(new URL('pdf.min.mjs', dir).href)) as Pdfjs;
        // Node 里是假 worker:照这个地址在本进程里 import(不写它就去找不带 .min 的 pdf.worker.mjs,没拷)
        lib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', dir).href;
        return lib;
      }
      const spec = 'pdfjs-dist/legacy/build/pdf.min.mjs';
      return (await import(spec)) as Pdfjs;
    } finally {
      console.log = log; console.warn = warn;
    }
  })();
  pdfjs.catch(() => { pdfjs = null; });
  return pdfjs;
}

/** 只按需读取本地文件的区间；收件时只翻前五页，不取整册文字或图。 */
const fileSource = (file: string) => ({ url: pathToFileURL(file).href, disableStream: true, disableAutoFetch: true });

export async function sampleBook(file: string): Promise<{ pages: number; hasText: boolean; coverLines: string[] }> {
  const lib = await loadPdfjs();
  const task = lib.getDocument({ ...fileSource(file), disableFontFace: true, verbosity: 0 });
  try {
    const doc = await task.promise;
    const coverLines: string[] = [];
    let hasText = false;
    for (let n = 1; n <= Math.min(doc.numPages, 5); n++) {
      const page = await doc.getPage(n);
      let line = '';
      for (const item of (await page.getTextContent()).items) {
        if (!('str' in item)) continue;
        if (item.str.trim()) hasText = true;
        if (n !== 1 || coverLines.length >= 6) continue;
        line += item.str;
        if (item.hasEOL) {
          if (line.trim()) coverLines.push(line.trim().slice(0, 160));
          line = '';
        }
      }
      if (line.trim() && coverLines.length < 6) coverLines.push(line.trim().slice(0, 160));
      page.cleanup();
      if (hasText) break;
    }
    return { pages: doc.numPages, hasText, coverLines };
  } finally {
    await task.destroy();
  }
}

/** 同一次读原件得到 v3 的本地目录键及 v4 完整指纹。 */
export async function pdfIdentity(file: string) {
  const short = createHash('sha1'), full = createHash('sha256');
  let bytes = 0;
  for await (const chunk of createReadStream(file)) {
    short.update(chunk); full.update(chunk); bytes += chunk.length;
  }
  return { sha: short.digest('hex').slice(0, 16), sha256: full.digest('hex'), bytes };
}
export async function bookFingerprint(file: string): Promise<string> { return (await pdfIdentity(file)).sha; }

/**
 * 读 PDF 每一页的文字(PdfItem:基线从页顶量)和页上画的田字格、填空、表格、小方框(./textbook-cells.ts;画图的指令读不出就当没有)。
 * 读画图的指令时不解页上的图(maxImageSize: 1,pdf.js 把图都跳过):要解的话广东版科学二上 163 张高清 CMYK 的 JPEG 读一遍 20 秒,跳过 0.5 秒,
 * 人教数学二上 3.4 秒 → 1.3 秒(2026-11-25 量的);只要线和字,用不着图。cells: false 只读文字(字体就只有 pdf.js 的编号)
 */
export async function readPdfPages(data: Uint8Array | string, opts: { cells?: boolean } = {}): Promise<PdfPage[]> {
  const lib = await loadPdfjs();
  // fontExtraProperties:字体对象带上真名(FZKTRJK--GBK1-0),不然只有 pdf.js 一页一页起的编号(g_d0_f17,同一种字换一页换个名)
  const task = lib.getDocument({ ...(typeof data === 'string' ? fileSource(data) : { data }), disableFontFace: true, verbosity: 0, maxImageSize: 1, fontExtraProperties: true });
  try {
    const doc = await task.promise;
    const out: PdfPage[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const vp = page.getViewport({ scale: 1 });
      // 先读画图的指令:字体是这时候载进 commonObjs 的,后面取文字才认得出真名
      let got: ReturnType<typeof opsCells> = { cells: [], boxes: [], tables: [], squares: [], formulaShapes: [], writingLines: [], marks: [] };
      if (opts.cells !== false) try { got = opsCells(await page.getOperatorList({ annotationMode: 0 }), lib.OPS as unknown as Record<string, number>, vp.transform); } catch { /* 画图的指令读不出:没有格子 */ }
      const tc = await page.getTextContent();
      const fonts = new Map<string, string>();
      const font = (id: string): string => {
        if (!fonts.has(id)) {
          let name = id;
          try { if (page.commonObjs.has(id)) name = String((page.commonObjs.get(id) as { name?: string }).name || id).replace(/^[A-Z]{6}\+/, ''); } catch { /* 没载进来:用编号 */ }
          fonts.set(id, name);
        }
        return fonts.get(id)!;
      };
      const items: PdfItem[] = [];
      for (const it of tc.items) {
        if (!('str' in it) || !it.str.trim()) continue;
        const [a, b, , , e, f] = it.transform as number[];
        // 换到页面左上角起的坐标要经视口:页面框的原点不一定是 (0,0)(人教的 PDF 是 (8.5, 8.5),只用页高翻 y 时字的框整体偏右上 8.5pt)
        const [x, y] = vp.convertToViewportPoint(e, f);
        items.push({ s: it.str, f: font(it.fontName), x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(Math.hypot(a, b) * 100) / 100, w: Math.round(it.width * 100) / 100 });
      }
      out.push({ n, w: vp.width, h: vp.height, items, ...(got.cells.length ? { cells: got.cells } : {}), ...(got.boxes.length ? { boxes: got.boxes } : {}), ...(got.tables.length ? { tables: got.tables } : {}), ...(got.squares.length ? { squares: got.squares } : {}), ...(got.formulaShapes.length ? { formulaShapes: got.formulaShapes } : {}), ...(got.writingLines.length ? { writingLines: got.writingLines } : {}), ...(got.marks.length ? { marks: got.marks } : {}) });
      page.cleanup();
    }
    return out;
  } finally {
    await task.destroy();
  }
}

/** file 可以是待整理文件；索引按放好后的册名判断数学、科学的版式。 */
export async function indexBookFile(file: string, cacheDir: string, name: string, readOnly = false, knownFingerprint?: string): Promise<BookIndex> {
  const sha = knownFingerprint ?? await bookFingerprint(file);
  const cache = join(cacheDir, `${sha}.json`);
  const title = name.replace(/\.pdf$/i, '');
  const old = await readFile(cache, 'utf8').then((s) => JSON.parse(s) as BookIndex).catch(() => null);
  if (old?.v === BOOK_INDEX_VERSION && old.sha === sha && old.layout === layoutOf(title)) return { ...old, file: name, title };
  const index = buildBookIndex(await readPdfPages(file), { file: name, sha, title });
  if (readOnly) return index;
  await mkdir(cacheDir, { recursive: true });
  const tmp = `${cache}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, JSON.stringify(index));
    await rename(tmp, cache);
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  }
  return index;
}

/** 同一个文件(路径 + 大小 + 改动时间)这个进程里只读一次 */
const memo = new Map<string, Promise<BookIndex | null>>();
const identities = new Map<string, Promise<Awaited<ReturnType<typeof pdfIdentity>>>>();

/** 目录按指纹匹配和打开课本共用，不需要先提取文字。正式安装仍会重新读取原件。 */
export async function cachedPdfIdentity(file: string) {
  const st = await stat(file);
  const stamp = [file, st.ino, st.size, st.ctimeMs].join('|');
  let identity = identities.get(stamp);
  if (!identity) {
    identity = pdfIdentity(file);
    identities.set(stamp, identity);
    identity.catch(() => identities.delete(stamp));
  }
  return { stamp, ...await identity };
}

/**
 * 一册的索引:缓存里有、版本对、指纹对就用;不然读 PDF 现做,写进缓存。文件不在 = null;PDF 读不了抛(调用的那层给家长说一句)。
 * cacheDir = `<workspace>/.cotutor/textbooks`
 * installed 只读安装时写好的索引，检查作业查讲法不为此现拆一册 PDF。
 */
export async function bookIndex(dir: string, cacheDir: string, name: string, readOnly: boolean | 'installed' = false, generation?: string): Promise<BookIndex | null> {
  if (readOnly === 'installed' && !existsSync(join(dirname(dirname(cacheDir)), 'textbook-zones'))) return null;
  const file = await bookFile(dir, name);
  if (!file) return null;
  const id = await cachedPdfIdentity(file);
  const legacy = vaultZonesDir(dir, id.sha);
  const installed = installedZonesDir(dirname(dirname(cacheDir)), id.sha256);
  let root = installed, active: string;
  if (generation) {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(generation)) return null;
    active = join(installed, '.packages', generation);
  } else {
    active = await activeZoneDir(installed);
    if (active === installed) {
      if (readOnly === 'installed') return null;
      root = legacy;
      active = await activeZoneDir(legacy);
    }
  }
  const key = [id.stamp, cacheDir, active, readOnly].join('|');
  let hit = memo.get(key);
  if (!hit) {
    hit = (async () => {
      if (active !== root) {
        const stored = await readFile(join(active, '.index.json'), 'utf8')
          .then(s => JSON.parse(s) as { sha256: string; index: BookIndex }).catch(() => null);
        if (stored?.sha256 === id.sha256 && stored.index?.v === BOOK_INDEX_VERSION) {
          const index = { ...stored.index, file: name, title: name.replace(/\.pdf$/i, ''), sha256: id.sha256 };
          if (root === installed && !retainGuideGeneration(active)) return null;
          indexGeneration.set(index, active);
          return index;
        }
      }
      if (generation || readOnly === 'installed') return null;
      const index = { ...await indexBookFile(file, cacheDir, name, readOnly), sha256: id.sha256 };
      indexGeneration.set(index, root);
      return index;
    })();
    memo.set(key, hit);
    hit.catch(() => memo.delete(key));
  }
  return hit;
}

/** 测试用:清掉进程里记着的 */
export function forgetBooks(): void {
  memo.clear();
  identities.clear();
}
