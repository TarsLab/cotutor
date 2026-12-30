/**
 * 舞台先取一课的文字与入口。点题才取当前版本的讲稿和程序，重试只清当前题的失败请求。
 * 页面切换后丢弃旧响应，不把前一课的脚本和画面装到新课。
 */
import type * as Pdfjs from 'pdfjs-dist';
import type { BookExplanation, BookPage, LessonPage, ZonePage } from '../../schema/index.ts';
import type { BookActivities } from '../../schema/book-activity.ts';
import type { BlankSize } from '../../schema/book-squares.ts';
import type { BookProgram } from '../../schema/book-program.ts';
import type { ProseOutline } from '../../schema/book-prose.ts';
import { openPdf } from './pdf.ts';
import { paperLoader, type LoadPaper } from './book-paper-load.ts';
import { pageGuides } from './book-page-guides.ts';
import type { BookSheet } from '../../chalk/index.ts';

const docs = new Map<string, { doc: Promise<Pdfjs.PDFDocumentProxy>; lifetime: AbortController }>();
// 离开舞台时 iframe 可能还在等浏览器回收。让 PDF.js 先丢掉解码图、绘图指令和后台任务。
// 进浏览器往返缓存时整个舞台会原样恢复，不能在这里拆掉它正在用的文档。
function closeBooks(event: PageTransitionEvent) {
  if (event.persisted) return;
  window.removeEventListener('pagehide', closeBooks);
  for (const { lifetime } of docs.values()) lifetime.abort();
  docs.clear();
}

/** 一本 PDF 只开一次(老师换一课、换一张卡都还是它);分段取,只拉要画的那几页 */
export function openDoc(url: string): Promise<Pdfjs.PDFDocumentProxy> {
  const existing = docs.get(url);
  if (existing) return existing.doc;
  if (!docs.size) window.addEventListener('pagehide', closeBooks);
  const lifetime = new AbortController();
  const doc = openPdf(url, lifetime.signal);
  docs.set(url, { doc, lifetime });
  doc.catch(() => {
    lifetime.abort();
    if (docs.get(url)?.doc === doc) docs.delete(url);
  });
  return doc;
}

export interface PageMaterial {
  revision?: string;
  generation?: string;
  outlines?: Record<string, ProseOutline>;
  followZones?: string[];

  activities?: BookActivities;
  practiceZones?: string[]; blankSizes?: Record<string, BlankSize[]>;
  guides?: ReturnType<typeof pageGuides>;
  loadPaper?: LoadPaper;
  loadGuide?(id: string): Promise<void>;
}

type Summary = Omit<PageMaterial, 'guides' | 'loadGuide' | 'loadPaper'> & { pages?: BookPage[]; zones?: ZonePage[] };

export async function bookSummary(p: Extract<LessonPage, { kind: 'book' }>, cancelled: () => boolean) {
  const query = new URLSearchParams({
    b: p.src, p: p.pages[0] + '-' + p.pages.at(-1), ...(p.entry ? { e: p.entry } : { l: p.title }), summary: '1',
  });
  const read = () => fetch('/api/kid/textbook/lines?' + query, { cache: 'no-store' }).catch(() => null);
  let r = await read();
  if (!cancelled() && (!r || r.status >= 500)) r = await read();
  if (!r?.ok) return null;
  return r.json().catch(() => null) as Promise<Summary | null>;
}

interface GuidePage extends PageMaterial {
  sheets: (BookSheet & { h: number })[];
  zones?: ZonePage[];
  base: Map<number, HTMLCanvasElement>;
  pdf: Pdfjs.PDFDocumentProxy | null;
}

export function attachGuides(g: GuidePage, source: string, current: () => boolean, changed: () => void) {
  g.guides = pageGuides(g.zones ?? [], g.sheets, g.base, g.pdf);
  const generation = g.generation;
  if (!generation) return;
  if (g.activities) g.loadPaper = paperLoader(source, generation, g.activities, current);
  const queries = new Map<string, Promise<void>>();
  g.loadGuide = id => {
    const pending = queries.get(id);
    if (pending) return pending;
    const entry = g.guides?.find(e => e.id === id);
    if (!entry) return Promise.resolve();
    const q = new URLSearchParams({ b: source, generation: generation, page: String(entry.page), id });
    const plan = g.activities?.[id];
    const programs = plan?.layout === 'explore' ? plan.parts.flatMap(p => p.work?.program ?? []) : [];
    if (programs.length) q.set('program', '1');
    const task = fetch('/api/kid/textbook/guide?' + q).then(async res => {
      if (!res.ok) throw new Error('讲稿读取失败');
      const { programs: loaded, programTicket, ...script }: BookExplanation & {
        programs?: BookProgram[]; programTicket?: string;
      } = await res.json();
      if (!current()) return;
      if (loaded?.length) {
        // 问题加载后即使断开家庭服务，也能开局、重玩和重听。
        const runtime = await import('./book-program-runtime.ts').catch(() => undefined);
        if (!current()) return;
        // 两问可能复用同一段脚本，各问仍有自己的录音。引擎缺失时照常播放录音。
        for (const [i, p] of programs.entries()) {
          const incoming = loaded[i];
          if (incoming?.id !== p.id) continue;
          p.bundle = incoming.bundle;
          if (programTicket && p.bundle) runtime?.onInvalidFrame(p.bundle, () => {
            void fetch('/api/kid/textbook/program-failure', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ticket: programTicket }),
            }).catch(() => undefined);
          });
        }
      }
      const zone = { id, kind: 'problem' as const, label: entry.label, box: entry.box, regions: entry.regions, explanation: script };
      const [full] = pageGuides([{ page: entry.page, zones: [zone] }], g.sheets, g.base, g.pdf);
      if (full) {
        // 只替换与讲稿有关的字段。原书画布是只读 getter，保留题区引用供答卷和跟学复用。
        entry.script = full.script;
        entry.images = full.images;
        entry.detail = full.detail;
        changed();
      }
    }).catch(() => { queries.delete(id); });
    queries.set(id, task);
    return task;
  };
}
