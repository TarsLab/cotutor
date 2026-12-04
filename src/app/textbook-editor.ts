/** 家长工作台与独立制作工具共用的页候选、逐课校验和框吸附。课堂与作者看到同一格的编号。 */
import { join } from 'node:path';
import { lessonName } from '../chalk/index.ts';
import { bookPageNames, type PageName } from '../memory/textbook-page-names.ts';
import { bookIndex, listBooks } from '../memory/textbook-pdf.ts';
import { linePermille } from '../memory/textbook-zones-rules.ts';
import { bookZones } from '../memory/textbook-zones.ts';
import { LINE_REF, ZONE_FORMAT, ZoneFileSchema, zoneStem, bookChrome, bookLessonKey, needsZones, resolveDraft, pickZones, spacedText, styleOf, walkZones, zonePageProblems, type BookIndex, type BookLesson, type BookLine, type BookPage, type BookZones, type PermilleBox, type Workspace, type Zone, type ZonePage, type ZoneRegion } from '../schema/index.ts';

/** 候选和作答区、字行算对上:重合(交 / 并)到这么多 */
const KIND_ZH: Record<string, string> = { model: '范字', trace: '描红', empty: '空格', blank: '填空', table: '表格的格', tick: '打勾的方框' };
const clip = (t: string, n: number): string => { const cs = Array.from(t); return cs.length > n ? `${cs.slice(0, n).join('')}…` : t; };
export const SNAP = 0.5;

export interface Book { file: string; index: BookIndex; zones: BookZones; names: Map<number, PageName>; warnings: string[] }

/** 一页的候选:文字层的行(L0…,一行里隔开的几截 L4.1…)、能写的格(id 就是作答区的 id:「4-格3」)、表格(T0…) */
export interface Candidates {
  page: number;
  name: string;
  printed: number | null;
  lines: { id: string; text: string; box: PermilleBox; chrome?: true; segs?: PermilleBox[] }[];
  cells: { id: string; kind: string; box: PermilleBox; ch?: string; m?: string; row?: number; col?: number; table?: string }[];
  tables: { id: string; box: PermilleBox }[];
}

export const iou = (a: readonly number[], b: readonly number[]): number => {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return a.every((v, k) => Math.abs(v - b[k]) <= 0.2) ? 1 : 0;
  const i = w * h;
  return i / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i);
};

/** 一册,照文件名(教材/ 里列得出的那个名字);没有、读不出 = null。工作台的分块页也用(src/app/http/dev-zones.ts) */
export async function loadBook(ws: Workspace, file: string): Promise<Book | null> {
  if (!(await listBooks(ws.paths.textbooks, null)).includes(file)) return null;
  const cache = join(ws.root, '.cotutor', 'textbooks');
  const index = await bookIndex(ws.paths.textbooks, cache, file);
  if (!index) return null;
  const n = bookPageNames(index);
  return { file, index, zones: await bookZones(ws.paths.textbooks, cache, index), names: new Map(n.pages.map((x) => [x.n, x])), warnings: n.warnings };
}

/** 页 n 落在目录上最里一层的哪一课(页码范围最小的那个);目录页、封面这种不在课里的 = null */
export function leafOf(index: BookIndex, n: number): BookLesson | null {
  return index.lessons.filter((l) => n >= l.pages[0] && n <= l.pages[1]).sort((a, b) => a.pages[1] - a.pages[0] - (b.pages[1] - b.pages[0]))[0] ?? null;
}

/** 这几页按课取全:每页所在的那一课的页都带上(工作台一课一课改) */
export function wholeLessons(index: BookIndex, want: readonly number[]): { lessons: { title: string; pages: [number, number] }[]; pages: number[] } {
  const lessons = new Map<string, { title: string; pages: [number, number] }>();
  const pages = new Set<number>();
  for (const n of want) {
    if (!index.pages.some((p) => p.n === n)) continue;
    const l = leafOf(index, n);
    if (!l) { pages.add(n); continue; }
    lessons.set(bookLessonKey(l), { title: lessonName(index.lessons, l), pages: l.pages });
    for (let k = l.pages[0]; k <= l.pages[1]; k++) if (index.pages.some((p) => p.n === k)) pages.add(k);
  }
  return { lessons: [...lessons.values()], pages: [...pages].sort((a, b) => a - b) };
}

/** 编程助手一次做的一组:目录上最里一层的一课(连着它的页),不在课里的页一页一组 */
export interface WorkGroup { key: string; title: string | null; pages: number[] }
export function workGroups(b: Pick<Book, 'index' | 'names'>, only?: readonly number[]): WorkGroup[] {
  const out = new Map<string, WorkGroup>();
  for (const p of b.index.pages) {
    if (only && !only.includes(p.n)) continue;
    const l = leafOf(b.index, p.n);
    const key = l ? bookLessonKey(l) : b.names.get(p.n)!.name;
    const g = out.get(key) ?? { key, title: l ? lessonName(b.index.lessons, l) : null, pages: [] };
    g.pages.push(p.n);
    out.set(key, g);
  }
  return [...out.values()];
}

/** 家长逐课预览。同页两篇各列一项，工作稿仍按物理页保存一份。 */
export function previewLessons(book: Pick<Book, 'index' | 'names'>) {
  const physical = new Map(workGroups(book).map((g) => [g.key, g.pages]));
  return book.index.lessons.flatMap((entry) => {
    const key = bookLessonKey(entry);
    const pages = entry.part ? book.index.pages.filter((p) => p.n >= entry.pages[0] && p.n <= entry.pages[1]).map((p) => p.n) : physical.get(key);
    return pages ? [{ key, entry, title: lessonName(book.index.lessons, entry), pages }] : [];
  });
}

/** 一行里隔开的几截(字的 sp):两截以上才有;框是那几个字的左右、这一行的上下 */
function lineSegs(p: BookPage, l: BookLine): PermilleBox[] | undefined {
  const runs: BookLine['chars'][] = [];
  for (const c of l.chars) { if (!runs.length || c.sp) runs.push([]); runs[runs.length - 1].push(c); }
  if (runs.length < 2) return undefined;
  return runs.map((r) => linePermille(p, { x1: r[0].x1, x2: r[r.length - 1].x2, y1: l.y1, y2: l.y2 }));
}

/** 一页的候选(从索引现取,和规则出分块看的是同一份);name = 这一页的页名(作答区 id 照它起头) */
export function candidatesOf(p: BookPage, name: string): Candidates {
  return {
    page: p.n,
    name,
    printed: p.printed,
    lines: p.lines.map((l, i) => { const segs = lineSegs(p, l); return { id: `L${i}`, text: spacedText(l), box: linePermille(p, l), ...(bookChrome(p, l) ? { chrome: true as const } : {}), ...(segs ? { segs } : {}) }; }),
    cells: (p.cells ?? []).map((c, i) => ({ id: `${name}-格${i}`, kind: c.kind, box: linePermille(p, c), ...(c.ch ? { ch: c.ch } : {}), ...(c.m ? { m: c.m } : {}), ...(c.r !== undefined ? { row: c.r + 1, col: (c.c ?? 0) + 1 } : {}), ...(c.t !== undefined ? { table: `T${c.t}` } : {}) })),
    tables: (p.tables ?? []).map((t, k) => ({ id: `T${k}`, box: linePermille(p, { x1: t[0], y1: t[1], x2: t[2], y2: t[3] }) })),
  };
}

/** 孩子要动手的候选(范字不算:那是照着写的字) */
export const WRITABLE = new Set(['trace', 'empty', 'blank', 'table', 'tick']);

/** 草稿:一课挑一份(同运行时);不在课里的页单页挑。工作台读一课时用 */
export function lessonDraft(b: Book, got: { lessons: { pages: [number, number] }[]; pages: number[] }): Map<number, ZonePage> {
  const draft = new Map<number, ZonePage>();
  for (const l of got.lessons) {
    const ns = got.pages.filter((n) => n >= l.pages[0] && n <= l.pages[1]);
    for (const z of pickZones(b.zones, ns).pages) draft.set(z.page, z);
  }
  for (const n of got.pages) if (!draft.has(n)) { const z = pickZones(b.zones, [n]).pages[0]; if (z) draft.set(n, z); }
  return draft;
}

/** 一行、一截的框:L4 → 这一行,L4.2 → 这一行的第二截;认不出 = null */
function refBox(cand: Candidates, ref: string): PermilleBox | null {
  const m = LINE_REF.exec(ref);
  const l = m ? cand.lines[Number(m[1])] : undefined;
  if (!l) return null;
  if (m![2] === undefined) return l.box;
  return l.segs?.[Number(m![2]) - 1] ?? null;
}

/** 一页的问题:这一页的候选、索引的页对着查;strict = 编程助手整页写的(有字的行都要有块认领) */
function pageProblems(zp: ZonePage, cand: Candidates, at: string, strict: boolean): { problems: string[]; notes: string[] } {
  const problems: string[] = [], notes: string[] = [];
  if (zp.kind && !needsZones(zp.kind) && !zp.zones.length && !zp.regions?.length) return { problems, notes };
  const byId = new Map(cand.cells.map((c) => [c.id, c]));
  const regions: { r: ZoneRegion; where: string }[] = [];
  walkZones(zp.zones, (z) => { for (const r of z.regions ?? []) regions.push({ r, where: `「${z.label}」` }); });
  for (const r of zp.regions ?? []) regions.push({ r, where: '页上' });
  for (const { r, where } of regions) {
    if (r.kind !== 'write' && r.kind !== 'tick') continue;
    const c = byId.get(r.id);
    if (c) { if (iou(c.box, r.box) < SNAP) problems.push(`${at}${where}的作答区 ${r.id}「${r.label}」:框和候选 ${r.id} 对不上(id 写候选的,框就照候选的)`); continue; }
    const near = cand.cells.find((x) => iou(x.box, r.box) >= SNAP);
    if (near) problems.push(`${at}${where}的作答区「${r.label}」就是候选 ${near.id}:id 写 ${near.id}(孩子写过的字照 id 存)`);
    else if (r.src !== 'measured') problems.push(`${at}${where}的作答区「${r.label}」:框不在候选里;照候选写,或者写脚本量好了加 "src": "measured"`);
  }
  const ignore = new Set(zp.ignore ?? []);
  for (const c of cand.cells) {
    if (!WRITABLE.has(c.kind) || ignore.has(c.id) || regions.some(({ r }) => r.id === c.id || iou(r.box, c.box) >= SNAP)) continue;
    problems.push(`${at}候选 ${c.id}(${KIND_ZH[c.kind] ?? c.kind}${c.table ? `,${c.table} 第 ${c.row} 行第 ${c.col} 格` : ''})没有作答区认领:漏了就补上;不是孩子要写的,把 "${c.id}" 写进这一页的 ignore`);
  }
  // 字行:每一行要对得上文字层的一行或一截;一块的行全是页眉页脚的,是标了不该标的
  const targets = cand.lines.flatMap((l) => [{ box: l.box, l }, ...(l.segs ?? []).map((box) => ({ box, l }))]);
  walkZones(zp.zones, (z) => {
    const hits = (z.rows ?? []).map((row) => targets.find((t) => iou(t.box, row) >= SNAP)?.l);
    hits.forEach((h, k) => { if (!h) problems.push(`${at}「${z.label}」第 ${k + 1} 行 [${z.rows![k].join(', ')}]:对不上文字层的行(写行号 L…)`); });
    if (hits.length && hits.every((h) => h?.chrome)) problems.push(`${at}「${z.label}」:标的是页眉页脚(社标、页码、「仅供个人学习使用」不标)`);
  });
  // 有字的行都要有块认领:在哪块的字行里,或者落在哪块的框里(插图里的字、表里的字)
  if (strict) {
    const boxes: PermilleBox[] = [], rows: PermilleBox[] = [];
    walkZones(zp.zones, (z) => { boxes.push(z.box); rows.push(...(z.rows ?? [])); });
    const inside = (b: PermilleBox, x: number, y: number): boolean => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
    for (const l of cand.lines) {
      if (l.chrome || !/[\p{Script=Han}\p{N}]/u.test(l.text)) continue;
      const cx = (l.box[0] + l.box[2]) / 2, cy = (l.box[1] + l.box[3]) / 2;
      if (rows.some((r) => inside(l.box, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2)) || boxes.some((b) => inside(b, cx, cy))) continue;
      problems.push(`${at}${l.id}「${clip(l.text, 12)}」没有块认领:写进哪一块的 rows,或者落在插图、表格那块的框里`);
    }
  }
  // 一层里的块叠得太多:多半框画大了
  const sibs = (zs: readonly Zone[]): void => {
    zs.forEach((a, i) => zs.slice(i + 1).forEach((b) => { if (iou(a.box, b.box) > 0.5) notes.push(`${at}「${a.label}」和「${b.label}」叠了一大半`); }));
    for (const z of zs) if (z.children) sibs(z.children);
  };
  sibs(zp.zones);
  return { problems, notes };
}

/**
 * 几课的分块一起查(prep 出来的目录、工作台改的一课都走这里):行号换成框,每页过形状,再查页名、id、cont、关系、对着这一页的候选和文字层查,最后一课里叫法不重名。
 * raw = PDF 页号 → 读进来的样子(还没过形状;读不出的写 {__bad: 原因});strict = 编程助手写的(有字的行都要有块认领;工作台改的是规则出的那份,只提醒)
 */
export function checkZonePages(book: Book, lessons: readonly { title: string; pages: [number, number] }[], raw: ReadonlyMap<number, unknown>, opts: { strict?: boolean } = {}): { pages: number; zones: number; regions: number; problems: string[]; notes: string[]; parsed: Map<number, ZonePage> } {
  const out = { pages: 0, zones: 0, regions: 0, problems: [] as string[], notes: [] as string[] };
  const parsed = new Map<number, ZonePage>();
  for (const [n, one] of raw) {
    const nm = book.names.get(n);
    const at = `页 ${nm?.name ?? n}(PDF 第 ${n} 页)`;
    const pg = book.index.pages.find((p) => p.n === n);
    if (!pg || !nm) { out.problems.push(`${at}:《${book.file}》没有这一页`); continue; }
    if (one && typeof one === 'object' && '__bad' in one) { out.problems.push(`${at}:${zoneStem(nm.name)}.json ${(one as { __bad: string }).__bad}`); continue; }
    const cand = candidatesOf(pg, nm.name);
    const r = ZoneFileSchema.safeParse(resolveDraft(one, (ref) => refBox(cand, ref), at, out.problems));
    if (!r.success) { out.problems.push(...r.error.issues.map((i) => `${at}:${i.path.map(String).join('.') || '(整页)'} ${i.message}`)); continue; }
    if (r.data.page !== n || r.data.name !== nm.name || r.data.kind !== nm.kind) { out.problems.push(`${at}:page、name、kind 照 book.md 写(${n}、${nm.name}、${nm.kind}),写的是 ${r.data.page}、${r.data.name}、${r.data.kind}`); continue; }
    parsed.set(n, r.data);
    out.pages++;
    out.regions += r.data.regions?.length ?? 0;
    walkZones(r.data.zones, (z) => { out.zones++; out.regions += z.regions?.length ?? 0; });
    out.problems.push(...zonePageProblems(r.data));
    // id 照页名起头,整册不重
    const stem = `${nm.name}-`;
    walkZones(r.data.zones, (z) => {
      if (!z.id.startsWith(stem)) out.problems.push(`${at}「${z.label}」:id「${z.id}」要照页名起头(${stem}1、${stem}2.1)`);
      for (const x of z.regions ?? []) if (!x.id.startsWith(stem)) out.problems.push(`${at}「${z.label}」的作答区「${x.label}」:id「${x.id}」要照页名起头(候选的格照抄,量的写 ${stem}量1)`);
    });
    for (const x of r.data.regions ?? []) if (!x.id.startsWith(stem)) out.problems.push(`${at}页上的作答区「${x.label}」:id「${x.id}」要照页名起头`);
    const pp = pageProblems(r.data, cand, at, opts.strict ?? false);
    out.problems.push(...pp.problems);
    out.notes.push(...pp.notes);
  }
  // cont 要指着上一页的一块(上一页在这一批里照这一批,不在照现在用的那份)
  const ids = (zp: ZonePage | undefined): Set<string> => { const s = new Set<string>(); if (zp) walkZones(zp.zones, (z) => s.add(z.id)); return s; };
  const canon = new Map<string, string>();
  for (const [n, zp] of [...parsed].sort((a, b) => a[0] - b[0])) {
    const prev = parsed.get(n - 1) ?? pickZones(book.zones, [n - 1]).pages[0];
    const there = ids(prev);
    walkZones(zp.zones, (z) => {
      if (!z.cont) return;
      if (!there.has(z.cont)) out.problems.push(`页 ${zp.name}「${z.label}」:cont「${z.cont}」不是上一页(${prev?.name ?? '没有'})的块`);
      else canon.set(z.id, canon.get(z.cont) ?? z.cont);
    });
  }
  // 一课里叫法不重名(接着上一页的那一截和它算一块):老师 [[看 …]] 照叫法找。小题(sub)只在同一块里不重名:
  // 一课里好几处「7×2」,老师写「练一练第 1 题的 7×2」找得到(src/chalk/kit/book.ts 的 bookTarget)
  for (const l of lessons) {
    const names = new Map<string, Set<string>>();
    for (const [n, zp] of parsed) if (n >= l.pages[0] && n <= l.pages[1]) walkZones(zp.zones, (z, _d, parent) => {
      const key = z.kind === 'sub' ? `${parent ? canon.get(parent.id) ?? parent.id : ''}\u0000${z.label}` : z.label;
      names.set(key, (names.get(key) ?? new Set()).add(canon.get(z.id) ?? z.id));
    });
    for (const [key, set] of names) {
      if (set.size < 2) continue;
      const [owner, label] = key.includes('\u0000') ? key.split('\u0000') : ['', key];
      out.problems.push(owner ? `《${l.title}》里同一块(${owner})下面有 ${set.size} 个小题都叫「${label}」(${[...set].join('、')}):同一道题里的小题不重名` : `《${l.title}》里有 ${set.size} 块都叫「${label}」(${[...set].join('、')}):老师说「看 ${label}」会找错,改成书上的号或从上往下数`);
    }
  }
  return { ...out, parsed };
}

/** 存之前:作答区的 id 是候选的换成候选的框,字行换成重合最多的那一行(或那一截)的框,每块记上样式 */
export function snapZonePage(zp: ZonePage, p: BookPage): ZonePage {
  const cand = candidatesOf(p, zp.name ?? String(p.n));
  const cells = new Map(cand.cells.map((c) => [c.id, c]));
  const targets = cand.lines.flatMap((l, i) => [{ box: l.box, l: p.lines[i] }, ...(l.segs ?? []).map((box) => ({ box, l: p.lines[i] }))]);
  const region = (r: ZoneRegion): ZoneRegion => { const c = cells.get(r.id); return c && iou(c.box, r.box) >= SNAP ? { ...r, box: c.box } : r; };
  const zone = (z: Zone): Zone => {
    const hits = (z.rows ?? []).map((row) => targets.map((x) => ({ x, s: iou(x.box, row) })).sort((a, b) => b.s - a.s)[0]);
    const style = styleOf(hits.flatMap((h) => (h && h.s >= SNAP ? [h.x.l] : [])));
    return {
      ...z,
      ...(style ? { style } : {}),
      ...(z.rows ? { rows: z.rows.map((row, k) => (hits[k] && hits[k].s >= SNAP ? hits[k].x.box : row)) } : {}),
      ...(z.regions ? { regions: z.regions.map(region) } : {}),
      ...(z.children ? { children: z.children.map(zone) } : {}),
    };
  };
  return { ...zp, v: ZONE_FORMAT, zones: zp.zones.map(zone), ...(zp.regions ? { regions: zp.regions.map(region) } : {}) };
}
