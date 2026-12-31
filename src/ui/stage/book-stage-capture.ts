/** 给老师的窗图、题图、圈选和首页预览。合成共用当前纸面，交付分别遵守页码、题号和请求标识。 */
import { paddedBox, sourceKey, type Box, type Geo } from './book-geometry.ts';
import { captureWindow, type ShotOptions } from './book-snapshot.ts';
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { bookRingAt, bookPageAt } from '../../chalk/index.ts';
import { lessonPage, lessonStep } from '../../board/lesson.ts';
import type { RingOutline } from '../../schema/index.ts';
import { pageQuestionBox } from './book-practice-questions.ts';
import { lessonPaperShot } from './book-hand-in.ts';
import { drawProseInk } from './book-prose.tsx';
import type { StageRing } from './protocol.ts';
import { GLIDE_MS, READ_IDLE_MS, type BookStageHandle } from './book-stage-scene.ts';
import type { BookCanvas, BookContacts, BookDesk, BookScene, BookStageProps } from './book-stage-scene.ts';
import type { BookCamera } from './book-stage-camera.ts';
import type { BookAnswers, BookPractice } from './book-stage-answers.ts';
import type { BookCells } from './book-stage-cells.ts';
import type { BookLayers } from './book-stage-layers.ts';

/** 首页册的内页缩略图长边，按两倍屏画。 */
const PREVIEW_SIDE = 480;
/** 窗停下来多久交窗里的图(清楚的那一块多半已经重画好了) */
const SHOT_MS = 1200;

export const visibleDrawn = (g: Geo, b: Box): boolean => g.sheets.every((sh) => sh.top >= b[3] || sh.top + sh.height <= b[1] || g.drawn.has(sh.n));

export function useBookCapture({
  focusReading,
  props: { onShot, readonly, onPreview, lesson, paper: requestPaper, onPaper, onLandscape, onSubmit },
  scene: { latest, geo, latestStrip, page, geoKey, whiteH, phase },
  canvas: { sharp, svg, landscape },
  contacts: { touchId, pen, gesture, lastHand },
  desk: { proseWork },
  camera: { cam, viewBox, landscapeCam, moveTo, unpickHere, squareFocus },
  practice: { squares },
  cells: { cellsRev, cellsHere, inProse, cellInk, oralLine, cellPaths },
  layers: { ink, sInk, teacherKey, stripKeyRef, pastRef },
  answers: { part, selected, squareKey, viewed, squareIndexNow, groupEl },
}: {
  focusReading: () => boolean;
  props: Pick<BookStageProps, 'onShot' | 'readonly' | 'onPreview' | 'lesson' | 'paper' | 'onPaper'
    | 'onLandscape' | 'onSubmit'>;
  scene: Pick<BookScene, 'latest' | 'geo' | 'latestStrip' | 'page' | 'geoKey' | 'whiteH' | 'phase'>;
  canvas: Pick<BookCanvas, 'sharp' | 'svg' | 'landscape'>;
  contacts: Pick<BookContacts, 'touchId' | 'pen' | 'gesture' | 'lastHand'>;
  desk: Pick<BookDesk, 'proseWork'>;
  camera: Pick<BookCamera, 'cam' | 'viewBox' | 'landscapeCam' | 'moveTo' | 'unpickHere' | 'squareFocus'>;
  practice: Pick<BookPractice, 'squares'>;
  cells: Pick<BookCells, 'cellsRev' | 'cellsHere' | 'inProse' | 'cellInk' | 'oralLine' | 'cellPaths'>;
  layers: Pick<BookLayers, 'ink' | 'sInk' | 'teacherKey' | 'stripKeyRef' | 'pastRef'>;
  answers: Pick<BookAnswers, 'part' | 'selected' | 'squareKey' | 'viewed' | 'squareIndexNow' | 'groupEl'>;
}, ref: React.ForwardedRef<BookStageHandle>) {
  const [paperN, setPaperN] = useState(0);
  const [visibleSheets, setVisibleSheets] = useState<number[]>([]);
  const shotTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(shotTimer.current), [readonly]);

  const shotKey = useRef('');
  const shotTries = useRef(0);
  const scheduleShot = (): void => {
    if (!onShot || readonly) return;
    window.clearTimeout(shotTimer.current);
    shotTimer.current = window.setTimeout(shoot, SHOT_MS);
  };
  /** 窗图的样子:窗、老师那一层、孩子的笔画、格子里写的、白纸条都没变就是同一张 */
  const shotKeyOf = (g: { key: string }, box: Box): string => `${g.key}|${box.join(',')}|${teacherKey.current}|${lessonPage(latest.current)?.kid.rings?.map((r) => r.id + (r.old ? '-' : '+')).join()}|${ink.current.length}|${cellsRev.current}|${stripKeyRef.current}|${sInk.current.length}`;
  /** 窗里的页都画好了才交;窗、老师的卡、孩子的笔画都没变就不再交 */
  const shoot = (): void => {
    const g = geo.current;
    if (!g || !onShot || readonly || touchId.current !== null || pen.current) return;
    const b = viewBox();
    if (!visibleDrawn(g, b)) { if (shotTries.current++ < 20) scheduleShot(); return; }
    shotTries.current = 0;
    const box = b.map((v) => Math.round(v)) as Box;
    const key = shotKeyOf(g, box);
    if (key === shotKey.current) return;
    const image = snapshot('image/jpeg');
    if (!image) return;
    shotKey.current = key;
    onShot(box, image, g.hw?.space ?? undefined, g.bookPage);
  };

  function drawStroke(ctx: CanvasRenderingContext2D, st: [number, number][]): void {
    ctx.beginPath();
    st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (st.length === 1) ctx.lineTo(st[0][0] + 0.1, st[0][1]);
    ctx.stroke();
  }

  function drawCells(ctx: CanvasRenderingContext2D): void {
    const written = lessonPage(latest.current)?.kid.cells ?? {};
    for (const c of cellsHere()) {
      if (!written[c.id]?.length || inProse(c.box)) continue;
      ctx.strokeStyle = cellInk(c);
      const lines = oralLine(c, written[c.id]);
      if (lines) {
        ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = cellInk(c);
        for (const line of lines) {
          ctx.font = line.size + 'px sans-serif';
          ctx.fillText(line.text, line.x, line.y);
        }
        ctx.restore();
        continue;
      }
      if (c.equation) {
        const [l, t, r, b] = c.box;
        ctx.save(); ctx.fillStyle = '#fff'; ctx.fillRect(l - 2, t - 2, r - l + 4, b - t + 4); ctx.restore();
      }
      const { paths, width } = cellPaths(c, written[c.id]);
      ctx.lineWidth = width;
      for (const st of paths) drawStroke(ctx, st);
    }
    if (proseWork.current) drawProseInk(ctx, proseWork.current.places, proseWork.current.store);
  }

  /** 窗此刻的样子导成一张图(交板是 png,交给老师看的窗是 jpeg):每页先画的那张、重画清楚的那一块 + 老师的圈 + 孩子的笔画,纸色打底 */
  const snapshot = useCallback((type: 'image/png' | 'image/jpeg' = 'image/png', opts: ShotOptions = {}) => {
    const g = geo.current;
    if (!g) return;
    return captureWindow({
      g, view: viewBox(), scale: cam.current.s, page: lessonPage(latest.current), sharp: sharp.current,
      svg: svg.current, past: pastRef.current, ink: ink.current, strip: latestStrip.current, stripInk: sInk.current, drawCells,
    }, type, opts);
  }, []);

  /** 跟学、答卷里提问时附给老师的图:只截当前小问的印刷原图和打开的作答区，不受窗的位置、缩放和转屏影响。 */
  function practiceShot(base: string, key: string): string | undefined {
    const g = geo.current;
    const shotArea = part?.key === key ? selected?.area : squares?.keys.includes(key) ? squares.area : undefined;
    if (!shotArea || readonly || page?.id !== base || key !== squareKey || !g || g.key !== geoKey || !g.drawn.has(shotArea.page)) return;
    const paper = g.base.get(shotArea.page);
    const review = viewed.current?.key === key ? viewed.current.progress.reviewStart : undefined;
    const target = review === undefined ? part : selected?.parts.find(p => p.start === review);
    const script = shotArea.script;
    const start = review ?? squares?.parts[squareIndexNow]?.start;
    const hit = start !== undefined ? script.methods[0].steps[start]?.hit : undefined;
    const box = target ? pageQuestionBox(shotArea, target) : hit ? script.grids?.[hit]?.box ?? script.targets?.[hit]?.[0] : undefined;
    if (!paper?.width || !box) return;
    // 课本画布已裁掉页脚，题框仍按整页千分比。沿用书页的纵向比例。
    const [x, y, r, b] = box, sx = paper.width / 1000, sy = shotArea.sy * sx;
    const width = (r - x + 6) * sx, height = (b - y + 6) * sy;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    const h = Math.ceil(height * 600 / width);
    const answer = groupEl.current ? lessonPaperShot(groupEl.current) : undefined;
    const answerH = answer?.width ? Math.ceil(600 * answer.height / answer.width) : 0;
    canvas.height = h + 40 + answerH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(paper, (x - 3) * sx, (y - 3) * sy, width, height, 20, 20, 600, h);
    if (answer && answerH) ctx.drawImage(answer, 20, h + 28, 600, answerH);
    return canvas.toDataURL('image/jpeg', 0.86);
  }

  function peek(onlyChanged = false): void {
    const g = geo.current, p = lessonPage(latest.current);
    if (readonly || !onPreview || !g || !p || p.kind === 'courseware' || g.key !== sourceKey(p, whiteH)) return;
    if (p.kind === 'book') {
      const n = bookPageAt(g.sheets, cam.current.cy);
      // 答卷或讲解定位时原书橡皮不可用。收卷复位时再核对可擦范围，预览页码仍随窗走。
      if (p.notebook && n && squareFocus.current === undefined) {
        setPaperN(n);
        // 横跨两张纸时，边缘那一张的笔迹也能擦，不能只看视口正中。
        const [, top, , bottom] = viewBox();
        const pages = g.sheets.filter(s => s.top < bottom && s.top + s.height > top).map(s => s.n);
        setVisibleSheets(old => old.length === pages.length && old.every((v, i) => v === pages[i]) ? old : pages);
      }
      if (n && (!onlyChanged || g.pdfPage !== n)) {
        g.pdfPage = n;
        g.previewed = true;
        onPreview({ page: p.id, pdfPage: n });
      }
      return;
    }
    if (!visibleDrawn(g, viewBox())) return;
    const image = snapshot('image/jpeg', { side: PREVIEW_SIDE });
    if (image) { g.previewed = true; onPreview({ page: p.id, image }); }
  }

  // 两个课名可能共用完全相同的几张 PDF 页，换课名时画布可以复用，页码要记给新的一课。
  useEffect(() => { if (page?.kind === 'book') peek(); }, [lesson.at]);

  /** 只在落笔时允许指着问的纸面上调用;传给页面的笔、录像的描线和局部图都从同一笔得到。 */
  function recognize(pts: [number, number][]): StageRing | undefined {
    const g = geo.current;
    const got = g?.zones && bookRingAt(pts, g.lines, g.sheets, g.zones);
    if (!got || !('poly' in got.result)) return;
    const r = got.result;
    let outline: RingOutline;
    if (r.kind === 'figure') outline = { poly: r.poly.map(([x, y]) => [x, y]) };
    else if (r.kind === 'words') outline = { boxes: r.segs.map((s) => paddedBox(s.box, 3)) };
    else outline = { boxes: r.zones.slice(0, 3).map((z) => paddedBox(z.box, 4)) };
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, '0')).join('');
    const state = lessonStep(latest.current, { t: 'stroke', pts, ring: { id, outline } });
    const crop = (r.kind === 'words' || r.kind === 'figure') ? snapshot('image/jpeg', { crop: paddedBox(r.box, got.charHeight), rings: lessonPage(state)?.kid.rings }) : undefined;
    return { ring: true, ringId: id, outline, ...(crop ? { crop } : {}) };
  }

  const paperDone = useRef('');

  useEffect(() => {
    if (readonly || !requestPaper || requestPaper.job === paperDone.current || requestPaper.page !== page?.id || phase !== 'ready') return;
    let timer = 0, tries = 0;
    const capture = () => {
      const g = geo.current;
      if (!g || g.key !== geoKey || latest.current.at !== requestPaper.page) return;
      if (!visibleDrawn(g, viewBox())) { if (++tries < 20) timer = window.setTimeout(capture, 150); return; }
      const image = snapshot('image/jpeg', { asSeen: true });
      if (image) { paperDone.current = requestPaper.job; onPaper?.(requestPaper.job, requestPaper.page, image); }
    };
    timer = window.setTimeout(capture, GLIDE_MS + 50);
    return () => window.clearTimeout(timer);
  }, [requestPaper?.job, requestPaper?.page, page?.id, phase, geoKey, readonly, onPaper, snapshot]);

  useImperativeHandle(ref, () => ({
    landscape(frame) {
      if (landscape.current) {
        const previous = landscape.current.framing();
        const before = landscape.current.observation();
        landscape.current.update(frame);
        const observation = landscape.current.observation();
        // 只在换观察对象或恢复随读时挪一次窗。拖动同一段时不抢走孩子手下的纸。
        const focus = before !== observation;
        if (!frame.off && !gesture.current && (focus || (frame.frame && !previous && performance.now() - lastHand.current >= READ_IDLE_MS))) {
          const resume = focus && observation === undefined;
          if (resume && focusReading()) return;
          const target = landscapeCam(resume);
          if (target) moveTo(target, true);
        }
      }
      else if (!frame.off && frame.ink) onLandscape({ type: 'landscapeReady', page: frame.page, session: frame.session, ok: false });
    },
    practiceShot,
    submit() {
      // 「给老师看」:窗里的图这时就交(不等停下来),老师这一轮看到的是他刚写完的样子
      const g = geo.current;
      const image = g && onShot && !readonly ? snapshot('image/jpeg') : undefined;
      if (image && g) {
        const b = viewBox().map(Math.round) as Box;
        shotKey.current = shotKeyOf(g, b);
        onShot!(b, image, g.hw?.space ?? undefined, g.bookPage);
      }
      onSubmit(g && !readonly && visibleDrawn(g, viewBox()) ? snapshot('image/jpeg', { asSeen: true }) : undefined);
    },
    peek,
    unpick() { unpickHere(false); },
  }));

  return { paperN, visibleSheets, peek, scheduleShot, recognize };
}

export type BookCapture = ReturnType<typeof useBookCapture>;
