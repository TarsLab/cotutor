/** 课页上能写的格和底部白板。纸面和给老师的窗图共用笔迹变换，收白板时保留孩子自己滚到的位置。 */
import { overlaps, type Box } from './book-geometry.ts';
import { el, pathD, TEACHER_INK } from './book-annotations.ts';
import { useEffect, useRef, useState } from 'react';
import { bookCellsOf, bookPick, type SceneCell } from '../../chalk/index.ts';
import { lessonPage } from '../../board/lesson.ts';
import { CELL_UNIT } from '../../schema/index.ts';
import { decodeOral } from '../../schema/book-squares.ts';
import { readCheck } from '../../schema/book-sharing-tasks.ts';
import { joinEquations, type WritingCell } from './book-practice-page.tsx';
import { equationPaths } from './blank-box.ts';
import { WRITE_INK, WRITE_WIDTH } from './paper-pen.ts';
import { TIAN } from '../../shared/tian.ts';
import { type Cam, LOOK_TOP_PX } from './book-stage-scene.ts';
import type { BookCanvas, BookContacts, BookDesk, BookScene, BookStageProps } from './book-stage-scene.ts';
import type { BookCamera } from './book-stage-camera.ts';
import type { BookPractice } from './book-stage-answers.ts';

// 只有课本上存在待回显的选项原笔才需要解码器。缓存代码，不缓存孩子的记录。
let optionInk: typeof import('./book-option-ink.ts') | undefined;

export function useBookCells({
  props: { readonly, color },
  scene: { geo, latest, page, geoKey },
  canvas: { view, svg },
  contacts: { lastHand },
  desk: { padCell, proseWork, setPad, setPaperPlace },
  camera: { cam, deskHeight, vsize, camTo, clamp, moveTo, screenOf, unpickHere },
  practice: { squares, questions, setWritingCell },
}: {
  props: Pick<BookStageProps, 'readonly' | 'color'>;
  scene: Pick<BookScene, 'geo' | 'latest' | 'page' | 'geoKey'>;
  canvas: Pick<BookCanvas, 'view' | 'svg'>;
  contacts: Pick<BookContacts, 'lastHand'>;
  desk: Pick<BookDesk, 'padCell' | 'proseWork' | 'setPad' | 'setPaperPlace'>;
  camera: Pick<BookCamera, 'cam' | 'deskHeight' | 'vsize' | 'camTo' | 'clamp' | 'moveTo' | 'screenOf'
    | 'unpickHere'>;
  practice: Pick<BookPractice, 'squares' | 'questions' | 'setWritingCell'>;
}, scheduleShot: () => void) {
  const [browsePaper, setBrowsePaper] = useState(false);

  /** 开白板前书停在哪、为露出这一格挪到了哪。收起时书还在挪到的地方就挪回去,孩子自己滚过就不动它 */
  const deskCam = useRef<{ from: Cam; to: Cam }>();
  const still = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** 这一格要是被白板或顶栏挡着,书挪到刚好露出它 */
  const revealCell = (immediate = false): void => {
    const c = padCell.current, v = view.current;
    if (!c || !v || !deskHeight.current) return;
    const [vw, vh] = vsize(), now = cam.current;
    const x = (sx: number): number => vw / 2 + (sx - now.cx) * now.s, y = (sy: number): number => vh / 2 + (sy - now.cy) * now.s;
    const shift = (a: number, b: number, lo: number, hi: number): number => (b - a > hi - lo ? (a + b - lo - hi) / 2 : b > hi ? b - hi : a < lo ? a - lo : 0);
    const dx = shift(x(c.box[0]), x(c.box[2]), 14, vw - 14), dy = shift(y(c.box[1]), y(c.box[3]), LOOK_TOP_PX, vh - deskHeight.current - 14);
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    const from = deskCam.current && camTo.current === deskCam.current.to ? deskCam.current.from : { ...now };
    const to = clamp({ s: now.s, cx: now.cx + dx / now.s, cy: now.cy + dy / now.s });
    moveTo(to, !immediate && !still());
    deskCam.current = { from, to };
  };
  /** 白板收起了:书挪回开白板前的地方 */
  const leaveDesk = (): void => {
    if (!deskHeight.current) return;
    const d = deskCam.current;
    deskHeight.current = 0;
    deskCam.current = undefined;
    const now = cam.current, to = clamp(d && camTo.current === d.to ? d.from : now);
    if (Math.abs(to.cx - now.cx) + Math.abs(to.cy - now.cy) > 0.5) moveTo(to, !still());
  };
  /** 书停稳了,正在写的那一格不在白板上面露着,就收起白板 */
  const checkDesk = (): void => {
    const c = padCell.current, v = view.current;
    if (!deskHeight.current || !v) return;
    if (!c) { leaveDesk(); return; }
    const at = screenOf(c.box), r = v.getBoundingClientRect();
    if (!at || at[3] <= r.top + LOOK_TOP_PX || at[1] >= r.bottom - deskHeight.current) closePad();
  };

  // ---- 课本上的田字格:孩子写的字缩进格里;点空格开白板 ----
  /** 这一课几页上的田字格(场景坐标);文字层还没拉下来是空的 */
  const cellsHere = (): WritingCell[] => {
    const g = geo.current, p = lessonPage(latest.current);
    if (!g || (p?.kind !== 'book' && p?.kind !== 'workbook')) return [];
    if (g.writingCells) return g.writingCells;
    const cells = joinEquations(bookCellsOf(g.lines, g.sheets, g.zones ?? []), g.practiceZones);
    // 摘要有时比铺页早到。只保留已经齐全的几何信息，当前笔迹仍从 latest 取。
    if (g.linesDone) g.writingCells = cells;
    return cells;
  };
  /** 原书和老师看到的窗图共用回显坐标。长短不同的答题横线按实际笔迹居中。 */
  const cellPaths = (c: WritingCell, strokes: [number, number][][]) => {
    const [x1, y1, x2, y2] = c.box, k = Math.max(x2 - x1, y2 - y1) / CELL_UNIT;
    const width = Math.min(x2 - x1, y2 - y1) * (inSheet(c.id) ? WRITE_WIDTH : TIAN.pen);
    if (c.option || c.checkbox && !readCheck(strokes)) return { paths: [], width };
    if (c.equation || c.response) {
      const question = c.response === 'question';
      const { paths, unit } = equationPaths(c.box, strokes, question);
      return { paths, width: question ? unit * WRITE_WIDTH : width };
    }
    const paths = strokes.map(st => st.map(([x, y]) => [x1 + x * k, y1 + y * k] as [number, number]));
    return { paths, width };
  };
  /** 数学答卷上的格用答卷那支铅笔,别的格是孩子在书上写的字 */
  const inSheet = (id: string): boolean => !!squares?.cells.includes(id) || questions.some(q => q.groups.some(g => g.includes(id)));
  const cellInk = (c: SceneCell): string => inSheet(c.id) ? WRITE_INK : TIAN.kid;
  // 听写和原格选择用孩子自己的文字回显。选项序号不能当作笔尖点列画回课本。
  const oralLine = (c: WritingCell, strokes: [number, number][][]) => {
    const oral = c.option ? optionInk?.pageMark(c.option, strokes) : c.response === 'question' && decodeOral(strokes);
    if (!oral || c.option?.kind === 'choice' && c.option.unmarked === oral) return;
    const text = c.option ? optionInk!.sheetPrintedText(c.option, oral) : oral.replace(/[?？]$/, '') || oral;
    const [l, t, r, b] = c.box;
    const x = (l + r) / 2, y = (t + b) / 2;
    // 数位表内的名称有时竖印在很窄的一列，孩子填的词和书上同向。
    if (c.option?.kind === 'choice' && b-t>1.65*(r-l) && /^[个十百千万亿]+位?$/.test(text)) {
      const pitch = Math.min((r-l)*.7, (b-t)*.92/text.length);
      return Array.from(text, (char,i)=>({ text:char,x,y:y+(i-(text.length-1)/2)*pitch,size:pitch*.9 }));
    }
    return [{ text, x, y, size: Math.min((b - t) * .8, (r - l) / text.length) }];
  };
  const inProse = (box: Box) => !!proseWork.current?.places.some(p => [...p.blanks.values()].some(b => overlaps(b, box)));
  const paintCells = (): void => {
    const layer = svg.current?.querySelector('.bk-cells');
    const p = lessonPage(latest.current);
    if (!layer) return;
    const written = p?.kid.cells ?? {};
    const out: SVGElement[] = [];
    for (const c of cellsHere()) {
      const st = written[c.id];
      // 跟学题的字另外存着，以前写在这一格的不再画，免得两份叠在一起
      if (!st?.length || inProse(c.box)) continue;
      if (c.option && !optionInk) {
        const g = geo.current;
        if (g && !g.loadingInk) {
          g.loadingInk = true;
          import('./book-option-ink.ts').then(ink => {
            optionInk = ink;
            g.loadingInk = false;
            if (geo.current === g && svg.current) { cellsRev.current++; paintCells(); scheduleShot(); }
          }, error => { g.loadingInk = false; console.warn('课本选项加载失败', error); });
        }
        continue;
      }
      const lines = oralLine(c, st);
      if (lines) {
        for (const line of lines) {
          const label = el('text', { x: String(line.x), y: String(line.y), 'font-size': String(line.size),
            'text-anchor': 'middle', 'dominant-baseline': 'central', fill: cellInk(c), 'data-cell': c.id });
          label.textContent = line.text;
          out.push(label);
        }
        continue;
      }
      if (c.equation) {
        const [l, t, r, b] = c.box;
        out.push(el('rect', { x: String(l - 2), y: String(t - 2), width: String(r - l + 4), height: String(b - t + 4), fill: '#fff' }));
      }
      const { paths, width } = cellPaths(c, st);
      for (const pts of paths) out.push(el('path', { d: pathD(pts.length === 1 ? [pts[0], [pts[0][0] + 0.1, pts[0][1]]] : pts), fill: 'none', stroke: cellInk(c), 'stroke-width': String(width), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-cell': c.id }));
    }
    layer.replaceChildren(...out);
  };
  /** 点中的地方是不是能写的格:空格、描红格,或写过的格(范字格照常点字) */
  const cellAt = (sx: number, sy: number): SceneCell | null => {
    if (readonly) return null;
    const written = lessonPage(latest.current)?.kid.cells ?? {};
    return cellsHere().find((c) => (c.kind !== 'model' || written[c.id]) && sx >= c.box[0] && sx <= c.box[2] && sy >= c.box[1] && sy <= c.box[3]) ?? null;
  };
  /** 能写的格:悬着(鼠标、笔)浅浅铺一层,手指按住深一点;正在写的那一格不铺 */
  const cellHinted = useRef<{ id: string; mode: 'press' | 'hover' } | null>(null);
  const cellPressTimer = useRef(0);
  const cellHint = (c: SceneCell | null, mode: 'press' | 'hover'): void => {
    const hl = svg.current?.querySelector('.bk-hl');
    if (!c || c.id === padCell.current?.id) {
      if (cellHinted.current?.mode === mode || !c) { hl?.querySelector('.bk-cell-hint')?.remove(); cellHinted.current = null; }
      return;
    }
    if (cellHinted.current?.id === c.id && cellHinted.current.mode === mode) return;
    hl?.querySelector('.bk-cell-hint')?.remove();
    hl?.append(el('rect', { x: String(c.box[0]), y: String(c.box[1]), width: String(c.box[2] - c.box[0]), height: String(c.box[3] - c.box[1]), class: 'bk-cell-hint', fill: color ?? TEACHER_INK, 'fill-opacity': mode === 'press' ? '0.14' : '0.06', stroke: color ?? TEACHER_INK, 'stroke-opacity': mode === 'press' ? '0.6' : '0.42', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke' }));
    cellHinted.current = { id: c.id, mode };
  };
  const markCell = (c: SceneCell | null): void => {
    const hl = svg.current?.querySelector('.bk-hl');
    hl?.querySelector('.bk-cell-on')?.remove();
    if (hl && c) hl.append(el('rect', { x: String(c.box[0]), y: String(c.box[1]), width: String(c.box[2] - c.box[0]), height: String(c.box[3] - c.box[1]), class: 'bk-cell-on', fill: TIAN.on, 'fill-opacity': '0.12', stroke: TIAN.on, 'stroke-width': '4', 'vector-effect': 'non-scaling-stroke' }));
  };
  const openPad = (c: SceneCell, browse = false): void => {
    const p = lessonPage(latest.current), g = geo.current;
    if (p?.kind === 'book' && p.notebook && !p.kid.noted) {
      if (g) g.pendingPad = { cell: c, hand: lastHand.current, browse };
      return;
    }
    unpickHere(true);
    window.clearTimeout(cellPressTimer.current);
    cellHint(null, 'press');
    padCell.current = c;
    setWritingCell(c.id);
    setBrowsePaper(browse);
    markCell(c);
    setPad(c);
  };
  useEffect(() => {
    const g = geo.current;
    if (!g?.pendingPad || !page?.kid.noted || g.key !== geoKey) return;
    const { cell, hand, browse } = g.pendingPad;
    delete g.pendingPad;
    if (!readonly && lastHand.current === hand) openPad(cell, browse);
  }, [geoKey, page?.kid.noted]);
  /** stay = 笔正要在书上落下,书先不挪,抬笔以后(settled)再挪回去 */
  const closePad = (stay = false): void => {
    padCell.current = null;
    markCell(null);
    setPad(null);
    setPaperPlace(undefined);
    if (!stay) leaveDesk();
  };
  /** 写完这一格接着写哪一格:同一页上同一种格,先往右、再往下,写过的跳过。没有了就是 undefined */
  const nextCell = (c: SceneCell): SceneCell | undefined => {
    const written = lessonPage(latest.current)?.kid.cells ?? {}, sheet = (x: SceneCell): string => x.id.split('.')[0];
    const mid = (x: SceneCell): number => (x.box[1] + x.box[3]) / 2, tall = c.box[3] - c.box[1];
    /** 差不到半格高算同一排 */
    const after = (a: SceneCell, b: SceneCell): number => (Math.abs(mid(a) - mid(b)) > tall / 2 ? mid(a) - mid(b) : a.box[0] - b.box[0]);
    let best: SceneCell | undefined;
    for (const x of cellsHere()) {
      if (x.kind === 'model' || (x.kind === 'blank') !== (c.kind === 'blank') || sheet(x) !== sheet(c) || written[x.id]?.length ||
          inSheet(x.id) || inProse(x.box) || after(x, c) <= 0) continue;
      if (!best || after(x, best) < 0) best = x;
    }
    return best;
  };
  /** 范字的拼音:写字表里同一排的范字格上按住能读出来的那个音 */
  const cellPinyin = (c: SceneCell): string | undefined => {
    const g = geo.current;
    if (!g || !c.m || c.kind === 'blank') return;
    const model = cellsHere().filter(x => x.kind === 'model' && x.ch === c.m).sort((a, b) => Math.abs(a.box[1] - c.box[1]) - Math.abs(b.box[1] - c.box[1]))[0];
    return model && bookPick(g.lines, g.sheets, (model.box[0] + model.box[2]) / 2, (model.box[1] + model.box[3]) / 2)?.py;
  };
  /** 田字格里写的字变过几回(窗图要不要重交照它;不拿整份笔画比,格子多了太长) */
  const cellsRev = useRef(0);

  return {
    browsePaper,
    checkDesk, cellsRev, paintCells, cellsHere, openPad, closePad, nextCell, cellPinyin, leaveDesk, deskCam,
    cellAt, cellHinted, cellHint, cellPressTimer, inProse, cellInk, oralLine, cellPaths, revealCell
  };
}

export type BookCells = ReturnType<typeof useBookCells>;
