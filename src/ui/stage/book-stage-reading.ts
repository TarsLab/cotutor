/** 课页的点读和目录高亮。读音、段落和目录入口各有命中范围，按住先提示，松手才交给页面。 */
import { tocAreas, type Box } from './book-geometry.ts';
import { el, TEACHER_INK } from './book-annotations.ts';
import { useRef } from 'react';
import { readClauseAt, bookPageAt, sayZoneAt, type SayZone, type ReadPart } from '../../chalk/index.ts';
import type { StageRead } from './protocol.ts';
import { SAY_PAD, MARK_GONE_MS, TOC_HOLD_MS } from './book-stage-scene.ts';
import type { BookCanvas, BookContacts, BookNavigation, BookScene, BookStageProps } from './book-stage-scene.ts';
import type { BookCamera } from './book-stage-camera.ts';
import type { BookPractice } from './book-stage-answers.ts';
import type { BookCells } from './book-stage-cells.ts';

export function useBookReading({
  props: { color, onHear, onRead, onOpen },
  scene: { geo, page },
  canvas: { svg, view },
  nav: { readNow, tocNow },
  contacts: { lastHand },
  camera: { unpickHere, toScene },
  practice: { onExercise },
  cells: { cellAt },
}: {
  props: Pick<BookStageProps, 'color' | 'onHear' | 'onRead' | 'onOpen'>;
  scene: Pick<BookScene, 'geo' | 'page'>;
  canvas: Pick<BookCanvas, 'svg' | 'view'>;
  nav: Pick<BookNavigation, 'readNow' | 'tocNow'>;
  contacts: Pick<BookContacts, 'lastHand'>;
  camera: Pick<BookCamera, 'unpickHere' | 'toScene'>;
  practice: Pick<BookPractice, 'onExercise'>;
  cells: Pick<BookCells, 'cellAt'>;
}) {
  /** 这一课写了念法的块(场景坐标;分块拉下来才有) */
  const sayZones = useRef<SayZone[]>([]);
  /** 这一课点读的几块(场景坐标;文字层拉下来才有);手指按着的那一截;孩子上次动手的时刻(读到窗外时挪不挪窗) */
  const readParts = useRef<ReadPart[]>([]);
  // 语文正文、园地题和三张字词表只亮正在念的一截。汉语拼音仍保留整块预览。
  const focusClause = (part: ReadPart) => page?.kind === 'book' && page.layout === 'prose' && part.info.list !== '汉语拼音';
  const readPress = useRef<{ k: number; s: number } | null>(null);
  const readPressTimer = useRef(0);
  /** 上回窗跟到的那一句(k.s);换了句才考虑挪窗 */
  const readPrevK = useRef('');

  const readPainted = useRef('');

  // ---- 点读:正在读的那一截铺一层学科色;手指按着的那一截描一圈 ----
  function speakingBoxes(r: StageRead): Box[] {
    const boxes = readParts.current[r.k]?.says[r.s ?? 0] ?? [];
    const sheets = geo.current?.sheets;
    if (!sheets || !boxes.length) return boxes;
    const n = r.pdfPage ?? (r.mode === 'loading' ? bookPageAt(sheets, (boxes[0][1] + boxes[0][3]) / 2) : undefined);
    return n ? boxes.filter((b) => bookPageAt(sheets, (b[1] + b[3]) / 2) === n) : boxes;
  }
  /** 照页面给的 read 铺正在读的那一截，按着的那一截描一圈。没变不重画，收掉的淡出。 */
  const paintRead = (): void => {
    const layer = svg.current?.querySelector('.bk-read'), sayer = svg.current?.querySelector('.bk-say');
    if (!layer || !sayer) return;
    const { on, read: r } = readNow.current;
    const parts = readParts.current;
    const focused = Boolean(r && parts[r.k] && focusClause(parts[r.k]));
    const finished = focused && (r?.whole || (r?.mode === 'paused' && r.reader?.state === 'done'));
    const active = on && r && !finished && r.k >= 0 && r.mode && parts[r.k] ? r : null;
    const press = readNow.current.on && readPress.current && parts[readPress.current.k] ? readPress.current : null;
    // 正在读(等合成、暂停)的那一截;点读一块时是那一块(跨页的两页上各一个框)
    const zr = readNow.current.hear && r?.zone && (r.mode === 'playing' || r.mode === 'loading') ? r.zone : '';
    const lit = zr ? sayZones.current.filter((z) => z.id === zr).map((z) => z.box) : active?.whole ? parts[active.k].says.flat() : active && (active.mode === 'playing' || active.mode === 'loading' || active.mode === 'paused') ? speakingBoxes(active) : [];
    const waiting = page?.kind === 'book' && page.layout === 'english' && r?.mode === 'loading';
    const key = JSON.stringify([active, press, parts.length, zr, lit.length, waiting]);
    if (key === readPainted.current) return;
    readPainted.current = key;
    const c = color ?? TEACHER_INK;
    // 按着的那一截:描一圈(松手、滚起来就拿掉)
    layer.replaceChildren();
    if (press) for (const b of parts[press.k].says[press.s] ?? []) layer.append(el('rect', { x: String(b[0] - SAY_PAD), y: String(b[1] - SAY_PAD), width: String(b[2] - b[0] + SAY_PAD * 2), height: String(b[3] - b[1] + SAY_PAD * 2), rx: '8', fill: c, 'fill-opacity': '0.06', stroke: c, 'stroke-opacity': '0.55', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke' }));
    // 截框:换了截旧的淡出、新的淡入;同一截只改深浅(暂停淡一半)
    const sayKey = lit.length && zr ? `z.${zr}` : lit.length && active ? `${active.k}.${active.whole ? 'all' : active.s ?? 0}.${active.pdfPage ?? ''}` : '';
    const cur = sayer.querySelector<SVGGElement>('g:not(.bk-gone)');
    if (cur && cur.dataset.say !== sayKey) { cur.classList.add('bk-gone'); window.setTimeout(() => cur.remove(), MARK_GONE_MS); }
    if (!sayKey) return;
    let g = cur?.dataset.say === sayKey ? cur : null;
    if (!g) {
      g = el('g', { 'data-say': sayKey }) as SVGGElement;
      for (const b of lit) g.append(el('rect', { x: String(b[0] - SAY_PAD), y: String(b[1] - SAY_PAD), width: String(b[2] - b[0] + SAY_PAD * 2), height: String(b[3] - b[1] + SAY_PAD * 2), rx: '6', fill: c }));
      sayer.append(g);
    }
    g.classList.toggle('bk-focused', !zr && focused);
    g.classList.toggle('bk-soft', !zr && active?.mode === 'paused');
    g.classList.toggle('bk-wait', waiting);
  };
  // ---- 点读一块(分块里写了念法的块):不画范围,按住、悬着才铺一层浅的学科色,单击念 ----
  const zoneHinted = useRef<{ id: string; mode: 'press' | 'hover' } | null>(null);
  /** 单击这一点会念哪一块:点读一块开着、不是能写的格、不是点读的一截(那两样先),框住它的最小的一块 */
  const zoneAt = (sx: number, sy: number): SayZone | null => {
    if (!readNow.current.hear || !sayZones.current.length || onExercise(sx, sy, 'read') || cellAt(sx, sy)) return null;
    if (readNow.current.on && readClauseAt(readParts.current, sx, sy)) return null;
    return sayZoneAt(sayZones.current, sx, sy);
  };
  const zoneHint = (z: SayZone | null, mode: 'press' | 'hover'): void => {
    const hl = svg.current?.querySelector('.bk-hl');
    const now = zoneHinted.current;
    if (!z) { if (now && (now.mode === mode || mode === 'press')) { hl?.querySelectorAll('.bk-zone-hint').forEach((x) => x.remove()); zoneHinted.current = null; } return; }
    if (now?.id === z.id && now.mode === mode) return;
    hl?.querySelectorAll('.bk-zone-hint').forEach((x) => x.remove());
    for (const b of sayZones.current.filter((x) => x.id === z.id).map((x) => x.box)) hl?.append(el('rect', { x: String(b[0] - SAY_PAD), y: String(b[1] - SAY_PAD), width: String(b[2] - b[0] + SAY_PAD * 2), height: String(b[3] - b[1] + SAY_PAD * 2), rx: '8', class: 'bk-zone-hint', fill: color ?? TEACHER_INK, 'fill-opacity': mode === 'press' ? '0.14' : '0.06' }));
    zoneHinted.current = { id: z.id, mode };
  };
  /** 单击了一块:告诉页面(它念、停) */
  const zoneTap = (z: SayZone): void => {
    zoneHint(null, 'press');
    unpickHere(true);
    onHear?.(z.id, z.label);
  };
  /** 手指点中的那一截;这一页不点读、没点在截上 = null */
  const clauseAt = (x: number, y: number): { k: number; s: number } | null => {
    if (!readNow.current.on) return null;
    const [sx, sy] = toScene(x, y);
    return onExercise(sx, sy, 'read') ? null : readClauseAt(readParts.current, sx, sy);
  };
  /** 按着的那一截描一圈(null = 拿掉) */
  const readPressShow = (h: { k: number; s: number } | null): void => {
    const now = readPress.current;
    if (now?.k === h?.k && now?.s === h?.s) return;
    readPress.current = h;
    paintRead();
  };
  /** 轻点了第 k 块第 s 截:告诉页面(它读、跳过去) */
  const readTap = (k: number, sn: number): void => {
    window.clearTimeout(readPressTimer.current);
    readPress.current = null;
    // 点句子是在选起读位置，紧接着读到下页时可以跟过去。手动滚页或缩放仍保留视口。
    lastHand.current = -Infinity;
    paintRead();
    unpickHere(true);
    const ps = readParts.current;
    if (page) onRead?.(k, sn, ps.map((pt) => pt.sents.length), ps.map((pt) => pt.no), page.id, ps.map((pt) => pt.info));
  };
  const tocShown = useRef<{ title: string; mode: 'press' | 'hover' } | null>(null);
  const tocPressTimer = useRef(0);
  /** 松手了、那一行停着等翻过去:这时别的手不算 */
  const tocGoing = useRef(false);
  /** 屏幕上这一点在目录的哪一项的范围里 */
  const tocAt = (x: number, y: number): ReturnType<typeof tocAreas>[number] | null => {
    const T = tocNow.current;
    if (!T.on || !view.current) return null;
    const [sx, sy] = toScene(x, y);
    return T.areas.find((a) => sx >= a.hit[0] && sx <= a.hit[2] && sy >= a.hit[1] && sy <= a.hit[3]) ?? null;
  };
  /** 铺那一项的范围(null = 拿掉):按着的深一点,悬着的浅一点 */
  const tocShow = (a: ReturnType<typeof tocAreas>[number] | null, mode: 'press' | 'hover'): void => {
    const hl = svg.current?.querySelector('.bk-hl');
    const old = hl?.querySelector('.bk-toc');
    if (!a || !hl) { old?.remove(); tocShown.current = null; return; }
    const c = tocNow.current.color, press = mode === 'press';
    const [x1, y1, x2, y2] = a.hit;
    const r = el('rect', { x: String(x1), y: String(y1 + 2), width: String(x2 - x1), height: String(Math.max(4, y2 - y1 - 4)), rx: '10', fill: c, 'fill-opacity': press ? '0.14' : '0.06', stroke: c, 'stroke-opacity': press ? '0.6' : '0.42', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke', class: 'bk-toc' });
    old?.remove();
    hl.append(r);
    tocShown.current = { title: a.title, mode };
  };
  /** 目录上轻点了一下:点在一项的范围里就铺上它、停一会儿告诉页面;点在空处什么都不做 */
  const tocTap = (x: number, y: number): void => {
    window.clearTimeout(tocPressTimer.current);
    const a = tocGoing.current ? null : tocAt(x, y);
    if (!a) { if (!tocGoing.current) tocShow(null, 'press'); return; }
    tocShow(a, 'press');
    tocGoing.current = true;
    window.setTimeout(() => {
      tocGoing.current = false;
      onOpen?.(a.title);
      // 页面翻过去了这一层跟着换掉;没翻过去(连不上)也别一直铺着
      window.setTimeout(() => { if (tocShown.current?.title === a.title && tocShown.current.mode === 'press') tocShow(null, 'press'); }, 1500);
    }, TOC_HOLD_MS);
  };

  return {
    readParts, focusClause, sayZones, readPress, readPressTimer, readPrevK,
    paintRead, tocShow, speakingBoxes, readPressShow, zoneHinted, zoneHint, clauseAt, readTap, zoneAt, zoneTap,
    tocGoing, tocPressTimer, tocAt, tocShown, tocTap
  };
}

export type BookReading = ReturnType<typeof useBookReading>;
