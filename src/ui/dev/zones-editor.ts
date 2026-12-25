/** 工作台只读检查教材与练习册的原页、分块和点读。教材讲稿可在原页试听。 */
import type { RegionKind, Zone, ZoneKind, ZonePage, ZoneRegion, ZoneWriter } from '../../schema/index.ts';

declare const $: (s: string, root?: ParentNode) => HTMLElement | null;
declare const h: (tag: string, attrs?: Record<string, unknown> | null, ...kids: unknown[]) => HTMLElement;
declare const api: (method: string, path: string, body?: unknown) => Promise<any>;
declare const copy: (text: string, btn: HTMLElement) => void;
declare const state: { tab: string };

type Box = [number, number, number, number];
interface ZnLessonRow { title: string; key: string; depth: number; leaf: boolean; printed: [number, number]; pages: [number, number]; which: 'vault' | 'rules' | 'mixed'; by?: ZoneWriter; at?: string }
interface ZnBook { file: string; sha: string; layout: string; pages: number; vaultPages: number; problems: string[]; lessons: ZnLessonRow[] }
interface ZnWbRow { name: string; title?: string; subject?: string; pages: number; questions: number; at?: string; why?: string }
interface ZnList { books: ZnBook[]; unreadable: string[]; workbooks?: ZnWbRow[] }
interface ZnLine { id: string; text: string; box: Box; chrome?: true; ch?: [number, number][] }
interface ZnCell { id: string; kind: string; box: Box; ch?: string; m?: string; row?: number; col?: number; table?: string }
interface ZnPage { n: number; name: string; printed: number | null; w: number; h: number; zones: ZonePage; cand: { lines: ZnLine[]; cells: ZnCell[]; tables: { id: string; box: Box }[] }; by?: ZoneWriter; at?: string }
interface ZnLesson { kind?: 'workbook'; tongbian?: boolean; file: string; title: string; sha: string; layout: string; lessons: { title: string; pages: [number, number] }[]; focus?: { page: number; top: number; title: string }; which: 'vault' | 'rules' | 'mixed' | 'workbook'; version: string; pages: ZnPage[]; check?: { problems: string[]; notes: string[] }; says?: number; at?: string }
type ZnSel = { kind: 'zone' | 'region'; id: string } | null;
interface ZnHit { x: number; y: number; tint: Box | null; tiers: { title: string; detail: string; win: boolean }[]; says: { label: string; say: string }[] }

const ZN_KIND: Record<ZoneKind, string> = { title: '课题', column: '栏目', example: '例题', problem: '题', sub: '小题', group: '一组', para: '自然段', table: '表格', figure: '插图', note: '注释', bubble: '泡泡', other: '别的字' };
const ZN_RKIND: Record<RegionKind, string> = { write: '写', circle: '圈', draw: '画', link: '连线', underline: '画线', trace: '描写', tick: '打勾' };
const ZN_WHO: Record<ZoneWriter, string> = { rules: '规则出的', agent: '编程助手', workbench: '工作台', pack: '分块包' };
const ZN_WRITABLE = new Set(['trace', 'empty', 'blank', 'table', 'tick']);

const ZN = {
  list: null as ZnList | null,
  /** 看的是课本的一课还是一册练习册(只看) */
  src: 'book' as 'book' | 'workbook',
  book: '',
  key: '',
  data: null as ZnLesson | null,
  work: new Map<number, ZonePage>(),
  n: 0,
  sel: null as ZnSel,
  hover: '' as string,
  mode: 'pick' as 'pick' | 'kid',
  layers: { zones: true, regions: true, cand: true, rows: false },
  hit: null as ZnHit | null,
  last: null as { x: number; y: number } | null,
  pop: null as ZnCell | null,
  /** 左边目录上点开、收起过的单元(没点过的:当前这一课在里面就开着) */
  open: new Map<string, boolean>(),
  thumbs: new Map<string, HTMLCanvasElement>(),
  pdf: null as { file: string; doc: Promise<any> } | null,
  W: 600,
  msg: '',
  audio: null as HTMLAudioElement | null,
  el: {} as { act?: HTMLElement; left?: HTMLElement; tool?: HTMLElement; page?: HTMLElement; ov?: HTMLElement; side?: HTMLElement; mid?: HTMLElement; form?: HTMLElement; tree?: HTMLElement; check?: HTMLElement },
};

const znArea = (b: readonly number[]): number => (b[2] - b[0]) * (b[3] - b[1]);
const znIn = (x: number, y: number, b: readonly number[]): boolean => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
const znIou = (a: readonly number[], b: readonly number[]): number => {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), hh = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || hh <= 0) return 0;
  const i = w * hh;
  return i / (znArea(a) + znArea(b) - i);
};
const znPage = (): ZnPage | null => ZN.data?.pages.find((p) => p.n === ZN.n) ?? null;
const znWork = (): ZonePage | null => ZN.work.get(ZN.n) ?? null;
const znH = (): number => { const p = znPage(); return p ? Math.round((ZN.W * p.h) / p.w) : ZN.W * 1.4; };
const znWhen = (iso?: string): string => (iso ? iso.slice(5, 10) + ' ' + iso.slice(11, 16) : '');
/** 看的是练习册:只看不改 */
const znWb = (): boolean => ZN.src === 'workbook';
/** 练习册的册名带书名号(册名自己带了的不再加) */
const znWbTitle = (): string => { const t = ZN.data?.title ?? ZN.book; return /^《.*》/.test(t) ? t : '《' + t + '》'; };

// ——— 页上的东西 ———

/** 这一页的块按树走一遍 */
function znWalk(zs: readonly Zone[], f: (z: Zone, depth: number, parent: Zone | null, list: Zone[]) => void, depth = 0, parent: Zone | null = null): void {
  for (const z of zs) { f(z, depth, parent, zs as Zone[]); if (z.children) znWalk(z.children, f, depth + 1, z); }
}

/** 找一块、一个作答区:在哪个列表里、外面套着谁(从外到里) */
function znFind(sel: ZnSel): { zone?: Zone; region?: ZoneRegion; list: (Zone | ZoneRegion)[]; host: Zone | null; chain: Zone[] } | null {
  const zp = znWork();
  if (!zp || !sel) return null;
  if (sel.kind === 'region') {
    for (const r of zp.regions ?? []) if (r.id === sel.id) return { region: r, list: zp.regions!, host: null, chain: [] };
  }
  let got: ReturnType<typeof znFind> = null;
  const go = (zs: Zone[], chain: Zone[]): void => {
    for (const z of zs) {
      if (got) return;
      if (sel.kind === 'zone' && z.id === sel.id) { got = { zone: z, list: zs, host: chain[chain.length - 1] ?? null, chain }; return; }
      if (sel.kind === 'region') for (const r of z.regions ?? []) if (r.id === sel.id) { got = { region: r, list: z.regions!, host: z, chain: [...chain, z] }; return; }
      if (z.children) go(z.children, [...chain, z]);
    }
  };
  go(zp.zones, []);
  return got;
}

function znAllRegions(zp: ZonePage): { r: ZoneRegion; host: Zone | null }[] {
  const out: { r: ZoneRegion; host: Zone | null }[] = (zp.regions ?? []).map((r) => ({ r, host: null }));
  znWalk(zp.zones, (z) => { for (const r of z.regions ?? []) out.push({ r, host: z }); });
  return out;
}

/** 没人认领的候选:孩子要动手的格,没有作答区的 id 是它、也没有框和它重合一半的,也不在 ignore 里 */
function znLoose(): ZnCell[] {
  const p = znPage(), zp = znWork();
  if (!p || !zp) return [];
  const rs = znAllRegions(zp).map((x) => x.r);
  const ignore = new Set(zp.ignore ?? []);
  return p.cand.cells.filter((c) => ZN_WRITABLE.has(c.kind) && !ignore.has(c.id) && !rs.some((r) => r.id === c.id || znIou(r.box, c.box) >= 0.5));
}

function znStack(x: number, y: number): ({ kind: 'cand'; c: ZnCell } | { kind: 'zone' | 'region'; id: string })[] {
  const zp = znWork();
  if (!zp) return [];
  const out: ({ kind: 'cand'; c: ZnCell } | { kind: 'zone' | 'region'; id: string })[] = [];
  if (ZN.layers.cand) for (const c of znLoose()) if (znIn(x, y, c.box)) out.push({ kind: 'cand', c });
  if (ZN.layers.regions) for (const { r } of znAllRegions(zp).filter((v) => znIn(x, y, v.r.box)).sort((a, b) => znArea(a.r.box) - znArea(b.r.box))) out.push({ kind: 'region', id: r.id });
  const zs: { z: Zone; d: number }[] = [];
  znWalk(zp.zones, (z, d) => { if (znIn(x, y, z.box)) zs.push({ z, d }); });
  zs.sort((a, b) => b.d - a.d || znArea(a.z.box) - znArea(b.z.box));
  for (const v of zs) out.push({ kind: 'zone', id: v.z.id });
  return out;
}

/** 单击:落最里面;同一处再点往外一层 */
function znClick(x: number, y: number): void {
  const st = znStack(x, y);
  const near = ZN.last && Math.abs(ZN.last.x - x) * ZN.W / 1000 <= 4 && Math.abs(ZN.last.y - y) * znH() / 1000 <= 4;
  ZN.last = { x, y };
  ZN.pop = null;
  if (!st.length) { ZN.sel = null; znPaint(); return; }
  let k = 0;
  if (near) {
    const at = st.findIndex((s) => s.kind !== 'cand' && ZN.sel && s.kind === ZN.sel.kind && s.id === ZN.sel.id);
    k = at >= 0 ? (at + 1) % st.length : 0;
  }
  const s = st[k];
  if (s.kind === 'cand') ZN.pop = s.c;
  else ZN.sel = { kind: s.kind, id: s.id };
  znPaint();
}

/** 当孩子点:能写的格开白板、再是框住这一点的有念法的最小的块;按住一个字(哪一科都行)才点字 */
function znKidHit(x: number, y: number): void {
  const p = znPage(), zp = znWork();
  if (!p || !zp) return;
  const hit: ZnHit = { x, y, tint: null, tiers: [], says: [] };
  const write = znAllRegions(zp).map((v) => v.r).filter((r) => r.kind === 'write' && znIn(x, y, r.box)).sort((a, b) => znArea(a.box) - znArea(b.box))[0];
  hit.tiers.push(write
    ? { title: '作答区「' + write.label + '」', detail: write.cell === 'model' ? '范字格 → 按住点字' : '写 → 开白板', win: write.cell !== 'model' }
    : { title: '作答区', detail: '这里没有能写的格(打勾、圈、连的格手指点不开卡)', win: false });
  const writes = Boolean(write && write.cell !== 'model');
  if (write) hit.tint = write.box;
  let ch = '';
  {
    for (const l of p.cand.lines) {
      const pad = (l.box[3] - l.box[1]) * 0.2;
      if (!l.ch || y < l.box[1] - pad || y > l.box[3] + pad || x < l.box[0] - pad || x > l.box[2] + pad) continue;
      const k = l.ch.findIndex(([a, b]) => Math.abs((a + b) / 2 - x) < (b - a) * 1.2);
      if (k >= 0) { ch = (l.text.match(/\p{Script=Han}/gu) ?? [])[k] ?? ''; if (!hit.tint) hit.tint = [l.ch[k][0], l.box[1], l.ch[k][1], l.box[3]]; break; }
    }
  }
  hit.tiers.push({ title: ch ? '字「' + ch + '」' : '字', detail: ch ? '按住 → 点字卡(轻点不点字)' : '这里没有字', win: false });
  const says: { z: Zone; a: number }[] = [];
  znWalk(zp.zones, (z) => { if (z.say && znIn(x, y, z.box)) says.push({ z, a: znArea(z.box) }); });
  says.sort((a, b) => a.a - b.a);
  hit.says = says.map((v) => ({ label: v.z.label, say: v.z.say! }));
  const third = !writes && says.length > 0;
  hit.tiers.push(says.length ? { title: '有念法的块「' + says[0].z.label + '」', detail: '念「' + says[0].z.say + '」', win: third } : { title: '有念法的块', detail: '这一点不在哪块有念法的块里', win: false });
  if (third) hit.tint = says[0].z.box;
  ZN.hit = hit;
  znPaintOverlay();
  znPaintSide();
}

async function znSay(text: string, btn: HTMLElement): Promise<void> {
  ZN.audio?.pause();
  btn.setAttribute('disabled', '');
  try {
    const r = await fetch('/api/parent/books/say', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(znWb() ? { w: ZN.book, text } : { b: ZN.book, text }), cache: 'no-store' });
    if (!r.ok) { const j = await r.json().catch(() => null); throw new Error((j && j.message) || 'HTTP ' + r.status); }
    ZN.audio = new Audio(URL.createObjectURL(await r.blob()));
    void ZN.audio.play();
  } catch (e) {
    alert('念不了:' + (e as Error).message);
  } finally {
    btn.removeAttribute('disabled');
  }
}

// ——— 画 ———

async function znPdf(): Promise<any> {
  if (ZN.pdf?.file === ZN.book) return ZN.pdf.doc;
  const base = '/stage/pdf/';
  const doc = (async () => {
    const lib = await import(/* @vite-ignore */ base + 'pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
    return lib.getDocument({ url: '/api/kid/textbook/pdf?b=' + encodeURIComponent(ZN.book), cMapUrl: base + 'cmaps/', cMapPacked: true, standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', rangeChunkSize: 1 << 16, disableAutoFetch: true, disableStream: true }).promise;
  })();
  ZN.pdf = { file: ZN.book, doc };
  doc.catch(() => { if (ZN.pdf?.doc === doc) ZN.pdf = null; });
  return doc;
}

/** 把 PDF 的一页画进 canvas(宽 w 个 CSS 像素) */
async function znDraw(cv: HTMLCanvasElement, n: number, w: number): Promise<boolean> {
  try {
    const doc = await znPdf();
    const page = await doc.getPage(n);
    const vp1 = page.getViewport({ scale: 1 });
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const vp = page.getViewport({ scale: (w / vp1.width) * dpr });
    cv.width = Math.round(vp.width);
    cv.height = Math.round(vp.height);
    await page.render({ canvas: cv, canvasContext: cv.getContext('2d'), viewport: vp, background: '#ffffff', annotationMode: 0 }).promise;
    return true;
  } catch {
    return false;
  }
}

const znPx = (b: readonly number[]): string => 'left:' + (b[0] / 10) + '%;top:' + (b[1] / 10) + '%;width:' + ((b[2] - b[0]) / 10) + '%;height:' + ((b[3] - b[1]) / 10) + '%;';

function znPaintOverlay(): void {
  const ov = ZN.el.ov, zp = znWork(), p = znPage();
  if (!ov || !zp || !p) return;
  ov.className = 'zn-ov';
  const out: HTMLElement[] = [];
  const blue = '47,94,158';
  if (ZN.mode === 'kid') {
    const hit = ZN.hit;
    if (hit) {
      if (hit.tint) out.push(h('div', { style: znPx(hit.tint) + 'background:rgba(47,127,193,.24);border-radius:3px' }));
      out.push(h('div', { class: 'zn-finger', style: 'left:' + hit.x / 10 + '%;top:' + hit.y / 10 + '%' }));
    }
    ov.replaceChildren(...out);
    return;
  }
  if (ZN.layers.rows) for (const l of p.cand.lines) out.push(h('div', { style: znPx(l.box) + 'background:rgba(138,135,129,.16);border-bottom:1px solid rgba(138,135,129,.55)' }));
  const f = znFind(ZN.sel);
  const chain = new Set((f?.chain ?? []).map((z) => z.id));
  const selZone = f?.zone ?? null;
  const sibs = new Set<string>();
  if (selZone) for (const z of f!.list as Zone[]) sibs.add(z.id);
  const kids = new Set((selZone?.children ?? []).map((z) => z.id));
  if (ZN.layers.zones) znWalk(zp.zones, (z, d) => {
    let border = '', bg = '', tag = false, on = false;
    if (selZone && z.id === selZone.id) { border = '2px solid rgb(' + blue + ')'; bg = 'rgba(' + blue + ',.07)'; tag = true; on = true; }
    else if (chain.has(z.id)) { border = '1.5px dashed rgb(' + blue + ')'; tag = true; }
    else if (ZN.sel) {
      if ((selZone && sibs.has(z.id)) || kids.has(z.id)) border = '1px solid rgba(' + blue + ',.55)';
      else if (d === 0) border = '1px solid rgba(' + blue + ',.22)';
      else if (d === 1) border = '1px dashed rgba(' + blue + ',.2)';
    } else if (d === 0) { border = '1.5px solid rgb(' + blue + ')'; tag = true; }
    else if (d === 1) border = '1px dashed rgba(' + blue + ',.6)';
    if (ZN.hover === z.id) { bg = 'rgba(' + blue + ',.12)'; if (!border) border = '1px solid rgba(' + blue + ',.55)'; }
    if (!border) return;
    out.push(h('div', { style: znPx(z.box) + 'border:' + border + ';border-radius:3px;' + (bg ? 'background:' + bg : '') },
      tag ? h('span', { class: 'zn-tag' + (on ? ' on' : '') + (z.box[1] < 30 ? ' in' : '') }, z.label) : null));
  });
  if (ZN.layers.regions) for (const { r, host } of znAllRegions(zp)) {
    const mine = f?.region?.id === r.id;
    const near = !ZN.sel || mine || (selZone && host?.id === selZone.id) || (f?.region && host === f.host);
    out.push(h('div', { style: znPx(r.box) + 'border-radius:2px;border:' + (mine ? '2px solid var(--accent);background:rgba(180,83,31,.12)' : '1.5px solid ' + (near ? 'var(--accent)' : 'rgba(180,83,31,.3)')) }));
  }
  if (ZN.layers.cand) for (const c of znLoose()) out.push(h('div', { style: znPx(c.box) + 'border:1.5px dashed var(--err);background:rgba(176,58,46,.06);border-radius:2px' }));
  if (ZN.pop) out.push(h('span', {class:'zn-tag'}, '候选格 ' + ZN.pop.id));
  ov.replaceChildren(...out);
}

function znPaintLeft(): void {
  const left = ZN.el.left, list = ZN.list;
  if (!left || !list) return;
  const wbMode = znWb();
  const book = wbMode ? undefined : list.books.find((b) => b.file === ZN.book);
  const parts: HTMLElement[] = [];
  if (list.books.length) {
    const sel = h('select', { id: 'zn-book', 'aria-label': '课本', on: { change: (e: Event) => { const v = (e.target as HTMLSelectElement).value; if (v) void znPick(v, ''); } } },
      ...(wbMode ? [h('option', { value: '', selected: true }, '(在看练习册)')] : []),
      ...list.books.map((b) => h('option', { value: b.file, selected: !wbMode && b.file === ZN.book }, b.file.replace(/\.pdf$/i, ''))));
    const head = h('div', { class: 'zn-card' }, h('label', { class: 'zn-lab', for: 'zn-book' }, '课本'), sel,
      book ? h('span', { class: 'num', style: 'font-size:11.5px;color:var(--faint)' }, '指纹 ' + book.sha.slice(0, 8) + (book.vaultPages ? ' · vault 里改过 ' + book.vaultPages + ' 页' : '')) : null);
    for (const f of list.unreadable) head.append(h('div', { class: 'zn-warn' }, '《' + f + '》读不出来'));
    for (const pr of book?.problems ?? []) head.append(h('div', { class: 'zn-warn' }, pr));
    parts.push(head);
  }
  if (book) {
    const tree = h('div', { class: 'zn-card zn-tree-l' });
    const cur = book.lessons.find((l) => l.key === ZN.key);
    const hidden: number[] = [];
    book.lessons.forEach((l) => {
      while (hidden.length && l.depth <= hidden[hidden.length - 1]) hidden.pop();
      if (hidden.length) return;
      if (!l.leaf) {
        const open = ZN.open.get(l.key) ?? Boolean(cur && cur.pages[0] >= l.pages[0] && cur.pages[1] <= l.pages[1]);
        tree.append(h('button', { type: 'button', class: 'zn-uh' + (open ? ' in' : ''), style: 'padding-left:' + (8 + l.depth * 10) + 'px', 'aria-expanded': String(open), on: { click: () => { ZN.open.set(l.key, !open); znPaintLeft(); } } }, (open ? '⌄ ' : '› ') + l.title));
        if (!open) hidden.push(l.depth);
        return;
      }
      const tag = l.which === 'rules' ? h('span', { class: 'st' }, '规则') : h('span', { class: 'st info' }, (l.by ? ZN_WHO[l.by] : 'vault') + (l.at ? ' ' + l.at.slice(5, 10) : ''));
      tree.append(h('button', { type: 'button', class: 'zn-ls' + (l.key === ZN.key ? ' on' : ''), style: 'margin-left:' + l.depth * 10 + 'px;width:calc(100% - ' + l.depth * 10 + 'px)', on: { click: () => { void znPick(ZN.book, l.key); } } },
        h('b', {}, l.title), h('span', {}, h('span', { class: 'num', title: 'PDF 第 ' + l.pages[0] + '–' + l.pages[1] + ' 页' }, '页 ' + l.printed[0] + (l.printed[1] !== l.printed[0] ? '–' + l.printed[1] : '')), tag)));
    });
    parts.push(tree);
  }
  // 练习册:练习册/ 下每一册;读不出来的也列,说为什么(点不开)
  const wbs = list.workbooks ?? [];
  if (wbs.length) {
    const card = h('div', { class: 'zn-card zn-tree-l' }, h('span', { class: 'zn-uh in', style: 'cursor:default' }, '⌄ 练习册'));
    for (const w of wbs) {
      const on = wbMode && w.name === ZN.book;
      const meta = w.why ? h('span', { class: 'st err' }, '读不出来') : h('span', { class: 'st' }, '排版脚本' + (w.at ? ' ' + w.at.slice(5, 10) : ''));
      const row = h('button', { type: 'button', class: 'zn-ls' + (on ? ' on' : ''), title: w.why ?? (w.title ?? w.name), on: { click: () => { if (!w.why) void znPickWorkbook(w.name); } } },
        h('b', { style: w.why ? 'color:var(--faint)' : '' }, w.name), h('span', {}, h('span', { class: 'num' }, w.why ? '' : w.pages + ' 页 · ' + w.questions + ' 题'), meta));
      if (w.why) row.setAttribute('aria-disabled', 'true');
      card.append(row);
      if (w.why) card.append(h('div', { class: 'zn-warn', style: 'margin:0 0 4px 8px' }, w.why));
    }
    parts.push(card);
  }
  if (ZN.data) {
    const grid = h('div', { class: 'zn-thumbs' });
    for (const p of ZN.data.pages) {
      let pic: HTMLElement;
      if (wbMode) pic = h('img', { alt: '', src: '/api/kid/workbook/image?w=' + encodeURIComponent(ZN.book) + '&p=' + p.n, loading: 'lazy' });
      else {
        const tk = ZN.book + '|' + p.n;
        let cv = ZN.thumbs.get(tk);
        if (!cv) { cv = h('canvas', { 'aria-hidden': 'true' }) as HTMLCanvasElement; ZN.thumbs.set(tk, cv); void znDraw(cv, p.n, 36); }
        pic = cv;
      }
      grid.append(h('button', { type: 'button', class: 'zn-th' + (p.n === ZN.n ? ' on' : ''), title: wbMode ? '第 ' + p.n + ' 页' : '页 ' + p.name + '(PDF 第 ' + p.n + ' 页)', on: { click: () => znGo(p.n) } }, pic, h('small', {}, wbMode ? String(p.n) : p.name)));
    }
    parts.push(h('div', { class: 'zn-card' }, h('span', { class: 'zn-lab' }, wbMode ? '这一册的页' : '这一课的页'), grid));
    if (wbMode) parts.push(h('p', { class: 'zn-lab', style: 'padding:0 4px;line-height:1.55' }, '练习册是排版脚本出的,这里只看。要改,复制一句给编程助手,它改脚本重跑。'));
  }
  left.replaceChildren(...parts);
}

function znPaintTool(): void {
  const tool = ZN.el.tool, p = znPage();
  if (!tool || !ZN.data || !p) return;
  const seg = h('div', { class: 'seg', role: 'tablist' },
    h('button', { type: 'button', role: 'tab', class: ZN.mode === 'pick' ? 'on' : '', 'aria-selected': String(ZN.mode === 'pick'), on: { click: () => { ZN.mode = 'pick'; ZN.hit = null; znPaint(); } } }, '选块'),
    h('button', { type: 'button', role: 'tab', class: ZN.mode === 'kid' ? 'on' : '', 'aria-selected': String(ZN.mode === 'kid'), on: { click: () => { ZN.mode = 'kid'; ZN.pop = null; znPaint(); } } }, '当孩子点'));
  const layDefs = znWb() ? ([['zones', '块', 'z'], ['regions', '作答区', 'r'], ['rows', '字行', 'w']] as const) : ([['zones', '块', 'z'], ['regions', '作答区', 'r'], ['cand', '候选', 'c'], ['rows', '字行', 'w']] as const);
  const lay = layDefs.map(([k, t, c]) => {
    const on = ZN.layers[k];
    const b = h('button', { type: 'button', class: 'zn-tg ' + c + (on ? ' on' : ''), 'aria-pressed': String(on), on: { click: () => { ZN.layers[k] = !on; znPaint(); } } }, h('i'), t);
    if (ZN.mode === 'kid') b.setAttribute('disabled', '');
    return b;
  });
  const k = ZN.data.pages.findIndex((x) => x.n === ZN.n);
  const prev = h('button', { type: 'button', class: 'btn small', 'aria-label': '上一页', on: { click: () => znGo(ZN.data!.pages[k - 1].n) } }, '‹');
  const next = h('button', { type: 'button', class: 'btn small', 'aria-label': '下一页', on: { click: () => znGo(ZN.data!.pages[k + 1].n) } }, '›');
  if (k <= 0) prev.setAttribute('disabled', '');
  if (k >= ZN.data.pages.length - 1) next.setAttribute('disabled', '');
  const src = znWb() ? h('span', { class: 'st' }, '排版脚本出的') : ZN.data.which === 'rules' ? h('span', { class: 'st' }, '规则出的') : h('span', { class: 'st info' }, (p.by ? ZN_WHO[p.by] : '改好的') + (p.at ? ' ' + znWhen(p.at) : ''));
  tool.replaceChildren(...[seg,
    h('div', { style: 'display:flex;flex-wrap:wrap;gap:2px' }, ...lay),
    h('div', { class: 'right' }, prev, h('span', { style: 'font-size:13px;padding:0 4px' }, znWb() ? '第 ' + p.n + ' 页' : '页 ' + p.name + ' · PDF ' + p.n), next, src)].filter((x): x is HTMLElement => x !== null));
}

function znPath(f: NonNullable<ReturnType<typeof znFind>>): string {
  return [...f.chain.map((z) => z.label), (f.zone ?? f.region)!.label].join('的');
}

/** 「要改?」:练习册由排版脚本写,这里不改;复制一句给编程助手,家长补上要改成什么 */
function znAskAgent(f: NonNullable<ReturnType<typeof znFind>>): HTMLElement {
  const line = '练习册' + znWbTitle() + znPath(f) + ':';
  return h('div', { class: 'zn-sec zn-ask' },
    h('span', { style: 'font-size:13px' }, h('b', {}, '要改?'), h('span', { class: 'zn-lab' }, '练习册由排版脚本写,这里改了,脚本一重跑就没了。说给编程助手:')),
    h('div', { class: 'zn-quote' }, line, h('span', { style: 'color:var(--faint)' }, '(这里写要改成什么)')),
    h('button', { type: 'button', class: 'btn small soft', style: 'align-self:flex-start', on: { click: (e: Event) => copy(line, e.currentTarget as HTMLElement) } }, '复制这一句'));
}

const znDl = (rows: [string, unknown][]): HTMLElement => h('dl', { class: 'zn-dl' }, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));

function znZoneView(z: Zone, f: NonNullable<ReturnType<typeof znFind>>): HTMLElement[] {
  // 没写念法的:孩子点它念外面最近一层写了念法的(舞台照框住那一点的最小的有念法的块)
  const up = [...f.chain].reverse().find((y) => y.say);
  const sayText = z.say ?? up?.say;
  const sayBtn = sayText ? h('button', { type: 'button', class: 'btn small', style: 'align-self:flex-start', on: { click: (e: Event) => { void znSay(sayText, e.currentTarget as HTMLElement); } } }, z.say ? '▶ 念一遍' : '▶ 念外一层') : null;
  const out: HTMLElement[] = [h('div', { class: 'zn-sec' },
    znDl([['种类', ZN_KIND[z.kind]], ['叫法', z.label], ['念法', z.say ?? h('span', { class: 'zn-lab' }, up ? '没写 · 孩子点它念外一层「' + up.say + '」' : '没写 · 孩子点它不念')], ['id', h('span', { class: 'num' }, z.id)], ['框', h('span', { class: 'num' }, z.box.map((v) => Math.round(v)).join(' '))]]),
    sayBtn)];
  if (z.regions?.length) out.push(h('div', { class: 'zn-sec' }, h('span', { class: 'zn-lab' }, '作答区 ' + z.regions.length + ' 个'),
    ...z.regions.map((r) => h('button', { type: 'button', class: 'zn-reg', on: { click: () => { ZN.sel = { kind: 'region', id: r.id }; znPaint(); } } }, h('i'), r.label, h('span', { class: 'st' }, ZN_RKIND[r.kind]), h('span', { class: 'num' }, r.id)))));
  // 给老师的:小题常只写了答案,练什么、怎么引写在外面那道题上,一起摆出来
  const host = [...f.chain].reverse().find((y) => y.teacher?.goal);
  const t = z.teacher ?? {};
  const name = (id: string): string => z.regions?.find((r) => r.id === id)?.label ?? id;
  const thing = (id: string): string => z.objects?.find((o) => o.id === id)?.label ?? id;
  const rows: [string, unknown][] = [];
  if (t.goal) rows.push(['练什么', t.goal]); else if (host) rows.push(['练什么', h('span', {}, host.teacher!.goal!, h('span', { class: 'zn-lab' }, '(' + host.label + '的)'))]);
  if (t.hint) rows.push(['卡住了', t.hint]); else if (!t.goal && host?.teacher?.hint) rows.push(['卡住了', h('span', {}, host.teacher.hint, h('span', { class: 'zn-lab' }, '(' + host.label + '的)'))]);
  for (const a of t.answers ?? []) rows.push(['答案', h('span', {}, a.at.map(name).join('、') + ':', h('b', {}, [...(a.ok ? [a.ok.join(' 或 ')] : []), ...(a.links ? [a.links.map(([l, r]) => thing(l) + '—' + thing(r)).join('、')] : []), ...(a.note ? [a.note] : [])].join(';')))]);
  if (t.note) rows.push(['备注', t.note]);
  if (rows.length) out.push(h('div', { class: 'zn-sec' }, h('span', { class: 'zn-lab' }, '给老师的 · 不给孩子'), znDl(rows)));
  for (const prep of t.prep ?? []) {
    const method = z.explanation?.methods.find(m => m.id === prep.method);
    if (method) out.push(h('div', { class: 'zn-sec' }, h('span', { class: 'zn-lab' }, '检查作业备课 · ' + method.name),
      znDl([['练什么', prep.goal], ['何时用', prep.when], ['先会什么', prep.needs], ['怎么引', prep.hint], ['在哪停', prep.stop]])));
  }
  if (znWb()) out.push(znAskAgent(f));
  out.push(h('div', { class: 'zn-sec', style: 'flex-direction:row' },
    h('button', { type: 'button', class: 'btn small', disabled: !f.host, on: { click: () => { if (f.host) { ZN.sel = { kind: 'zone', id: f.host.id }; znPaint(); } } } }, '往外一层')));
  return out;
}

function znRegionView(r: ZoneRegion, f: NonNullable<ReturnType<typeof znFind>>): HTMLElement[] {
  const ans = (f.host?.teacher?.answers ?? []).filter((a) => a.at.includes(r.id));
  return [
    h('div', { class: 'zn-sec' }, znDl([['种类', ZN_RKIND[r.kind]], ['名字', r.label], ['id', h('span', { class: 'num' }, r.id)], ['框', h('span', { class: 'num' }, r.box.map((v) => Math.round(v)).join(' '))],
      ...ans.map((a): [string, unknown] => ['答案', h('b', {}, [...(a.ok ? [a.ok.join(' 或 ')] : []), ...(a.note ? [a.note] : [])].join(';') || '连线')])])),
    ...(znWb() ? [znAskAgent(f)] : []),
    h('div', { class: 'zn-sec', style: 'flex-direction:row' },
      h('button', { type: 'button', class: 'btn small', disabled: !f.host, on: { click: () => { if (f.host) { ZN.sel = { kind: 'zone', id: f.host.id }; znPaint(); } } } }, '往外一层')),
  ];
}

function znTree(): HTMLElement {
  const zp = znWork()!;
  const box = h('div', { style: 'display:flex;flex-direction:column' });
  znWalk(zp.zones, (z, d) => {
    const regs = z.regions?.length ?? 0;
    const meta = [z.say ? '念' : '', regs ? regs + ' 格' : '', z.teacher ? '给老师' : ''].filter(Boolean).join(' · ');
    const on = ZN.sel?.kind === 'zone' && ZN.sel.id === z.id;
    const row = h('div', { class: 'zn-tr' + (on ? ' on' : ''), style: 'padding-left:' + (8 + d * 16) + 'px',
      on: {
        click: () => { ZN.sel = { kind: 'zone', id: z.id }; ZN.pop = null; znPaint(); },
        mouseenter: () => { ZN.hover = z.id; znPaintOverlay(); },
        mouseleave: () => { if (ZN.hover === z.id) { ZN.hover = ''; znPaintOverlay(); } },
      } }, h('span', { class: 'zn-k' }, ZN_KIND[z.kind]), h('span', { class: 'l' }, z.label), meta ? h('span', { class: 'm' }, meta) : null);
    box.append(row);
  });
  const loose = zp.regions?.length ?? 0;
  if (loose) box.append(h('div', { class: 'zn-tr', style: 'cursor:default;color:var(--muted)' }, '不在哪一块里的格 ' + loose + ' 个'));
  if (!zp.zones.length) box.append(h('p', { class: 'note', style: 'padding:4px 8px' }, '这一页没有块。'));
  return box;
}

function znPaintTree(): void {
  const el = ZN.el.tree;
  if (!el || !znWork()) return;
  el.replaceChildren(h('h3', { style: 'padding:0 8px' }, '这一页的块', h('small', {}, '悬停一行，页上那块亮')), znTree());
}

function znPaintCheck(): void {
  const el = ZN.el.check, d = ZN.data;
  if (!el || !d) return;
  if (znWb()) {
    const wc = d.check ?? { problems: [], notes: [] };
    el.replaceChildren(
      h('span', { style: 'display:flex;align-items:center;gap:8px;font-size:13px' }, h('span', { class: 'st ' + (wc.problems.length ? 'err' : 'ok') }, '检查'), wc.problems.length ? wc.problems.length + ' 条要改' : '这一册没有要改的'),
      ...wc.problems.slice(0, 30).map((t) => h('div', { class: 'zn-prob' }, t)),
      ...wc.notes.slice(0, 10).map((t) => h('div', { class: 'zn-note' }, '提醒:' + t)),
      h('span', { class: 'zn-lab' }, '同 cotutor workbook check · ' + d.pages.length + ' 页 · ' + d.pages.reduce((n, x) => n + x.zones.zones.length, 0) + ' 题 · ' + (d.says ?? 0) + ' 块写了念法'),
      h('span', { class: 'num', style: 'font-size:11.5px;color:var(--faint)' }, '练习册/' + ZN.book + '/workbook.json' + (d.at ? ' · ' + znWhen(d.at) : '')));
    return;
  }
  el.replaceChildren();
}

function znPaintSide(): void {
  const side = ZN.el.side;
  if (!side || !ZN.data || !znWork()) return;
  const secs: HTMLElement[] = [];
  if (ZN.mode === 'kid') {
    ZN.el.form = ZN.el.tree = ZN.el.check = undefined;
    const hit = ZN.hit;
    secs.push(h('div', { class: 'zn-sec' }, h('h3', {}, '这一下落在哪'), h('span', { class: 'zn-lab' }, '照孩子端的先后:先能写的格,再语文的字,再有念法的块;在页上点一下')));
    if (hit) {
      secs.push(h('div', { class: 'zn-sec', style: 'gap:6px' }, ...hit.tiers.map((t, k) => h('div', { class: 'zn-hit' + (t.win ? ' win' : '') }, h('span', { class: 'num' }, String(k + 1)), h('div', {}, h('b', {}, t.title), h('span', {}, t.detail), t.win ? h('small', {}, '落在这里') : null))),
        hit.tiers.every((t) => !t.win) ? h('div', { class: 'zn-note' }, '都不是:孩子点这里没有回应。') : null));
      if (hit.says.length) secs.push(h('div', { class: 'zn-sec' }, h('span', { class: 'zn-lab' }, '听一听 · 用点读的声音,合成过的不再花钱'),
        h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' }, ...hit.says.map((s) => h('button', { type: 'button', class: 'btn small', title: s.say, on: { click: (e: Event) => { void znSay(s.say, e.currentTarget as HTMLElement); } } }, '▶ ' + s.label)))));
    }
    side.replaceChildren(...secs);
    return;
  }
  const form = h('div', {});
  const f = znFind(ZN.sel);
  if (f) {
    const crumbs: unknown[] = [];
    for (const z of f.chain) crumbs.push(h('button', { type: 'button', on: { click: () => { ZN.sel = { kind: 'zone', id: z.id }; znPaint(); } } }, z.label), h('i', {}, '›'));
    crumbs.push(h('b', {}, (f.zone ?? f.region)!.label));
    form.append(h('div', { class: 'zn-sec' }, h('div', { class: 'zn-crumb' }, ...crumbs)), ...(f.zone ? znZoneView(f.zone, f) : znRegionView(f.region!, f)));
  }
  const tree = h('div', { class: 'zn-sec', style: 'padding-left:8px;padding-right:8px' });
  const check = h('div', { class: 'zn-sec' });
  ZN.el.form = form; ZN.el.tree = tree; ZN.el.check = check;
  znPaintTree();
  znPaintCheck();
  if (znWb()) {
    side.replaceChildren(form, tree, check, h('div', { class: 'zn-sec', style: 'gap:6px' }, h('span', { class: 'zn-lab' }, '页上的颜色'),
      h('span', { class: 'zn-legend' }, h('i', { style: 'border:1.5px solid var(--info)' }), '块:题实线、小题虚线'),
      h('span', { class: 'zn-legend' }, h('i', { style: 'border:1.5px solid var(--accent);border-radius:2px' }), '作答区:写、圈、画、连'),
      h('span', { class: 'zn-legend' }, h('i', { style: 'background:rgba(138,135,129,.16);border-bottom:1px solid rgba(138,135,129,.55);border-radius:0' }), '文字层的行'),
      h('span', { class: 'zn-lab', style: 'line-height:1.6' }, '没有「候选」:练习册的框是排版时记下的,本来就准。单击落到最里面,同一处再点往外一层;Esc 回外一层')));
    return;
  }
  side.replaceChildren(form, tree, check, h('div', { class: 'zn-sec', style: 'gap:6px' }, h('span', { class: 'zn-lab' }, '页上的颜色'),
    h('span', { class: 'zn-legend' }, h('i', { style: 'border:1.5px solid var(--info)' }), '块(最外一层实线,里面一层虚线)'),
    h('span', { class: 'zn-legend' }, h('i', { style: 'border:1.5px solid var(--accent);border-radius:2px' }), '作答区:写、圈、连、打勾'),
    h('span', { class: 'zn-legend' }, h('i', { style: 'border:1.5px dashed var(--err);border-radius:2px' }), '没人认领的候选(漏了的格)'),
    h('span', { class: 'zn-legend' }, h('i', { style: 'background:rgba(138,135,129,.16);border-bottom:1px solid rgba(138,135,129,.55);border-radius:0' }), '文字层的行'),
    h('span', { class: 'zn-lab', style: 'line-height:1.6' }, '单击落到最里面,同一处再点往外一层;Esc 回外一层')));
}

/** 页图:宽照中间那栏,换页、换宽才重画 */
function znPaintPage(): void {
  const page = ZN.el.page, p = znPage();
  if (!page || !p || !ZN.el.mid) return;
  const W = Math.max(320, Math.min(780, ZN.el.mid.clientWidth - 28));
  const key = ZN.book + '|' + p.n + '|' + W;
  page.style.width = W + 'px';
  page.style.height = Math.round((W * p.h) / p.w) + 'px';
  ZN.W = W;
  if (page.dataset.key === key) return;
  page.dataset.key = key;
  if (znWb()) {
    const img = h('img', { alt: '', src: '/api/kid/workbook/image?w=' + encodeURIComponent(ZN.book) + '&p=' + p.n });
    page.replaceChildren(img, ZN.el.ov!);
    return;
  }
  const cv = h('canvas', { 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const msg = h('p', { class: 'zn-msg' }, '在画页……');
  page.replaceChildren(cv, msg, ZN.el.ov!);
  void znDraw(cv, p.n, W).then((ok) => { if (ok) msg.remove(); else msg.textContent = '页图画不出来:舞台包没打包(pnpm run build:stage)或课本读不出。仍可查看题区。'; });
}

/** 页头右边:练习册是复制一句给编程助手;课本的这一课有讲解才能试听 */
function znPaintAction(): void {
  let guided = false;
  for (const p of ZN.data?.pages ?? []) znWalk(p.zones.zones, (z) => { guided ||= Boolean(z.explanation); });
  ZN.el.act?.replaceChildren(...(znWb() ? [h('button', { type: 'button', class: 'btn soft', on: { click: (e: Event) => {
    copy('练习册' + znWbTitle() + '(练习册/' + ZN.book + '/)要改:(这里写要改什么)。改排版脚本重跑,再 cotutor workbook check(用 cotutor-workbook 技能)', e.currentTarget as HTMLElement);
  } } }, '复制给编程助手的一句')] : guided ? [h('button', { type: 'button', class: 'btn soft', on: { click: () => {
    if (!znPage()) return;
    const q = new URLSearchParams({ file: ZN.book, lesson: ZN.key, page: String(ZN.n), zone: ZN.sel?.kind === 'zone' ? ZN.sel.id : '@page' });
    location.assign('/parent/book-guides?' + q);
  } } }, '试听讲稿')] : []));
}

function znPaint(): void {
  if (!ZN.data) return;
  znPaintAction();
  znPaintLeft();
  znPaintTool();
  znPaintPage();
  znPaintOverlay();
  znPaintSide();
  const q = znWb() ? '#zones?w=' + encodeURIComponent(ZN.book) + '&p=' + ZN.n : '#zones?b=' + encodeURIComponent(ZN.book) + '&l=' + encodeURIComponent(ZN.key) + '&p=' + ZN.n;
  if (state.tab === 'zones' && location.hash !== q) history.replaceState(null, '', q);
}

function znGo(n: number): void {
  if (!ZN.data?.pages.some((p) => p.n === n)) return;
  ZN.n = n; ZN.sel = null; ZN.pop = null; ZN.hit = null; ZN.last = null;
  znPaint();
}

// ——— 指针 ———

function znBindOverlay(ov: HTMLElement): void {
  ov.addEventListener('click', (event) => {
    const box = ov.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width * 1000, y = (event.clientY - box.top) / box.height * 1000;
    if (ZN.mode === 'kid') znKidHit(x, y); else znClick(x, y);
  });
}

async function znLoadList(): Promise<void> {
  ZN.list = await api('GET', '/api/dev/zones');
}

async function znOpen(book: string, key: string, n?: number): Promise<void> {
  const d: ZnLesson = await api('GET', '/api/dev/zones/lesson?b=' + encodeURIComponent(book) + '&l=' + encodeURIComponent(key));
  const keepSel = ZN.src === 'book' && ZN.book === book && ZN.key === key ? ZN.sel : null;
  ZN.src = 'book'; ZN.book = book; ZN.key = key; ZN.data = d;
  ZN.work = new Map(d.pages.map((p) => [p.n, JSON.parse(JSON.stringify(p.zones)) as ZonePage]));
  ZN.hit = null; ZN.pop = null;
  ZN.n = n && d.pages.some((p) => p.n === n) ? n : (d.focus?.page ?? d.pages[0].n);
  const work = ZN.n === d.focus?.page ? znWork()?.zones.find((z) => z.role === 'poem' && z.label === d.focus?.title) : undefined;
  ZN.sel = keepSel && znFind(keepSel) ? keepSel : work ? { kind: 'zone', id: work.id } : null;
  znPaint();
  if (!n && d.focus && ZN.el.page?.parentElement) ZN.el.page.parentElement.scrollTop = znH() * d.focus.top / 1000;
}

/** 打开一册练习册(只看):同一课的样子,没有撤销、检查照服务端给的那份(同 cotutor workbook check) */
async function znOpenWorkbook(name: string, n?: number): Promise<void> {
  const d: ZnLesson = await api('GET', '/api/dev/zones/workbook?w=' + encodeURIComponent(name));
  const keepSel = ZN.src === 'workbook' && ZN.book === name ? ZN.sel : null;
  ZN.src = 'workbook'; ZN.book = name; ZN.key = ''; ZN.data = d;
  ZN.work = new Map(d.pages.map((p) => [p.n, p.zones]));
  ZN.hit = null; ZN.pop = null;
  ZN.n = n && d.pages.some((p) => p.n === n) ? n : d.pages[0].n;
  ZN.sel = keepSel && znFind(keepSel) ? keepSel : null;
  znPaint();
}

async function znPickWorkbook(name: string): Promise<void> {
  try { await znOpenWorkbook(name); } catch (e) { alert('读不出这一册:' + (e as Error).message); }
}

/** 换一课、换一本:没存的问一次 */
async function znPick(book: string, key: string): Promise<void> {
  const b = ZN.list?.books.find((x) => x.file === book);
  if (!b) return;
  const want = key || (b.lessons.find((l) => l.leaf && l.which !== 'rules') ?? b.lessons.find((l) => l.leaf))?.key || '';
  if (!want) { ZN.src = 'book'; ZN.book = book; ZN.data = null; znShell(); return; }
  try { await znOpen(book, want); } catch (e) { alert('读不出这一课:' + (e as Error).message); }
}

function znShell(): void {
  const main = $('#zones');
  if (!main) return;
  const head = h('header', { class: 'ph' }, h('h1', {}, '分块'), h('span', { class: 'sub' }, '课本、练习册页上的块、能写的格、点了念什么、给老师的话'));
  if (!ZN.list?.books.length && !ZN.list?.workbooks?.length) {
    main.replaceChildren(h('div', { class: 'wrap zn-wrap' }, head, h('p', { class: 'note' }, ZN.list ? 'vault 的 教材/ 里还没有课本 PDF,练习册/ 里也还没有练习册。' : '在读……')));
    return;
  }
  const act = h('div', { class: 'right' });
  head.append(act);
  const left = h('section', { class: 'zn-left' });
  const tool = h('div', { class: 'zn-tool' });
  const ov = h('div', { class: 'zn-ov' });
  znBindOverlay(ov);
  const page = h('div', { class: 'zn-page' }, ov);
  const mid = h('section', { class: 'zn-mid' }, tool, h('div', { class: 'zn-stage' }, page));
  const side = h('section', { class: 'zn-side' });
  ZN.el = { act, left, tool, page, ov, side, mid };
  main.replaceChildren(h('div', { class: 'wrap zn-wrap' }, head, h('div', { class: 'zn' }, left, mid, side)));
  if (!ZN.data) { znPaintLeft(); side.replaceChildren(h('div', { class: 'zn-sec' }, h('p', { class: 'note' }, '左边挑一课或一册练习册。'))); }
}

/** dev-page 的 showTab 切到「分块」时调(export 只为过 noUnusedLocals,内联时剥掉) */
export async function renderZones(): Promise<void> {
  if (!ZN.list) {
    znShell();
    try { await znLoadList(); } catch (e) { $('#zones')?.replaceChildren(h('div', { class: 'wrap' }, h('p', { class: 'fb bad' }, '列不出来:' + (e as Error).message))); return; }
  }
  if (state.tab !== 'zones') return;
  if (ZN.data && ZN.el.ov?.isConnected) { znPaint(); return; }
  znShell();
  if (ZN.data) { znPaint(); return; }
  // #zones?b=<册>&l=<课>&p=<页>(练习册 #zones?w=<名>&p=<页>);没有就开第一本里改过的第一课,没有课本就开第一册练习册
  const q = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const wbs = (ZN.list!.workbooks ?? []).filter((w) => !w.why);
  const wantWb = wbs.find((w) => w.name === q.get('w')) ?? (ZN.list!.books.length ? undefined : wbs[0]);
  if (wantWb) { try { await znOpenWorkbook(wantWb.name, Number(q.get('p')) || undefined); } catch (e) { alert('读不出这一册:' + (e as Error).message); } return; }
  const books = ZN.list!.books;
  const book = books.find((b) => b.file === q.get('b')) ?? books[0];
  if (!book) return;
  const l = book.lessons.find((x) => x.key === q.get('l')) ?? book.lessons.find((x) => x.leaf && x.which !== 'rules') ?? book.lessons.find((x) => x.leaf);
  ZN.src = 'book'; ZN.book = book.file;
  if (!l) { znPaintLeft(); return; }
  try { await znOpen(book.file, l.key, Number(q.get('p')) || undefined); } catch (e) { alert('读不出这一课:' + (e as Error).message); }
}

document.addEventListener('keydown', (e) => {
  if (state.tab !== 'zones' || !ZN.data) return;
  const t = e.target as HTMLElement;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
  if (e.key === 'Escape') {
    if (ZN.pop) { ZN.pop = null; znPaint(); return; }
    const f = znFind(ZN.sel);
    ZN.sel = f?.host ? { kind: 'zone', id: f.host.id } : null;
    znPaint();
    return;
  }
});
window.addEventListener('resize', () => { if (state.tab === 'zones' && ZN.data) { znPaintPage(); znPaintOverlay(); } });
