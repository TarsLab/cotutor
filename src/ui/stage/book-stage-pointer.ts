/** 课页的指针与滚轮。跟踪第一根手指，笔在纸面上时忽略掌触，收笔才把这一笔交给页面。 */
import { el, pathD } from './book-annotations.ts';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { BOOK_TOC, KID_INK, KID_INK_WIDTH } from '../../chalk/index.ts';
import { inkSheet, lessonPage } from '../../board/lesson.ts';
import { LESSON_INK_POINTS, PEN_ASKS } from '../../schema/index.ts';
import { bookRub } from './book-pencil.ts';
import { capturePencil, usePencil, usePencilCancel } from './pencil.tsx';
import { TOC_PRESS_MS, TAP_PX } from './book-stage-scene.ts';
import type { BookCanvas, BookContacts, BookDesk, BookNavigation, BookScene, BookStageProps } from './book-stage-scene.ts';
import type { BookCamera } from './book-stage-camera.ts';
import type { BookAnswers, BookPractice } from './book-stage-answers.ts';
import type { BookCells } from './book-stage-cells.ts';
import type { BookLayers } from './book-stage-layers.ts';
import type { BookReading } from './book-stage-reading.ts';
import type { BookTaps } from './book-stage-taps.ts';
import type { BookCapture } from './book-stage-capture.ts';

/** 笔迹采样间距，也用来区分在数学题面上点一下和划一小笔。 */
const INK_STEP_PX = 2;
/** 手指按住一个字这么久不挪 = 长按(弹田字格);同 iOS 的长按 */
const LONG_MS = 500;

export function useBookPointer({
  props: { readonly, mousePen, onReader, onEditInk, onStroke, onWipe },
  scene: { page, phase, latestStrip, strip, geo, latest },
  canvas: { svg, landscape },
  nav: { canMark, readNow, tocNow, open },
  contacts: { pen, lastHand, touchId, gesture, trail },
  desk: { pad, padCell },
  camera: { cam, glide, zoom, moved, toScene, unpickHere, camTo, clamp, apply, settled },
  practice: { questions, onExercise },
  cells: { closePad, cellPressTimer, cellAt, cellHint, cellHinted },
  layers: { ink, sInk, paintInk, paintStrip },
  reading: { readPress, readPressTimer, readParts, clauseAt, readPressShow, zoneAt, zoneHint, tocGoing,
    tocPressTimer, tocAt, tocShow, tocShown, zoneHinted, tocTap },
  answers: { focusArea, cancelBookTap },
  taps: { inkHere, longPick, dismissTap, tap, nextHit, fingerTap, fling },
  capture: { paperN, visibleSheets, recognize, scheduleShot },
}: {
  props: Pick<BookStageProps, 'readonly' | 'mousePen' | 'onReader' | 'onEditInk' | 'onStroke' | 'onWipe'>;
  scene: Pick<BookScene, 'page' | 'phase' | 'latestStrip' | 'strip' | 'geo' | 'latest'>;
  canvas: Pick<BookCanvas, 'svg' | 'landscape'>;
  nav: Pick<BookNavigation, 'canMark' | 'readNow' | 'tocNow' | 'open'>;
  contacts: Pick<BookContacts, 'pen' | 'lastHand' | 'touchId' | 'gesture' | 'trail'>;
  desk: Pick<BookDesk, 'pad' | 'padCell'>;
  camera: Pick<BookCamera, 'cam' | 'glide' | 'zoom' | 'moved' | 'toScene' | 'unpickHere' | 'camTo' | 'clamp'
    | 'apply' | 'settled'>;
  practice: Pick<BookPractice, 'questions' | 'onExercise'>;
  cells: Pick<BookCells, 'closePad' | 'cellPressTimer' | 'cellAt' | 'cellHint' | 'cellHinted'>;
  layers: Pick<BookLayers, 'ink' | 'sInk' | 'paintInk' | 'paintStrip'>;
  reading: Pick<BookReading, 'readPress' | 'readPressTimer' | 'readParts' | 'clauseAt' | 'readPressShow'
    | 'zoneAt' | 'zoneHint' | 'tocGoing' | 'tocPressTimer' | 'tocAt' | 'tocShow' | 'tocShown'
    | 'zoneHinted' | 'tocTap'>;
  answers: Pick<BookAnswers, 'focusArea' | 'cancelBookTap'>;
  taps: BookTaps;
  capture: Pick<BookCapture, 'paperN' | 'visibleSheets' | 'recognize' | 'scheduleShot'>;
}) {
  const [writing, setDrawing] = useState(false);

  /** 长按:到 LONG_MS 还按着没挪就点那个字;fired = 点中了,松手不再算轻点 */
  const longTimer = useRef(0);
  const longFired = useRef(false);

  const notebook = page?.kind === 'book' && page.notebook && !readonly && !pad && phase === 'ready' ? page : null;
  const sheetInk = notebook?.kid.ink.some(st => inkSheet(notebook, st[0][1]) === paperN);
  const original = notebook?.layout === 'math' && !focusArea && canMark;
  const inView = (n: number) => visibleSheets.length ? visibleSheets.includes(n) : n === paperN;
  const hasInk = original && notebook.kid.ink.some(line => inView(inkSheet(notebook, line[0][1])));
  const restore = notebook?.kid.erased?.target;
  const originalRestore = original && restore && inView(Number(restore)) ? restore : undefined;
  const pencil = usePencil(hasInk ? notebook.id + '/' + paperN : undefined, () => !!pen.current);
  // WebKit 可能在抬笔后给起笔处的按钮补发 click。此时最后一笔已擦完，不能再用工具状态判断。
  const rubClick = useRef(false);
  const cancelPen = () => {
    const p = pen.current;
    if (!p) return;
    pen.current = null;
    setDrawing(false);
    if ('rub' in p) { pencil.lift(); paintInk(); }
    else p.el.remove();
  };
  usePencilCancel(pen, cancelPen);
  useLayoutEffect(() => {
    if (pen.current && 'rub' in pen.current && !pencil.erasing) cancelPen();
  }, [pencil.erasing]);

  const rubAt = (rub: ReturnType<typeof bookRub>, e: React.PointerEvent) => {
    pencil.point(e);
    const [x, y] = toScene(e.clientX, e.clientY);
    rub.move(x, y, cam.current.s);
  };

  const isPen = (e: React.PointerEvent) => e.pointerType === 'pen' || (!!mousePen && e.pointerType === 'mouse' && canMark);
  const down = (e: React.PointerEvent): void => {
    if (readonly || phase !== 'ready' || focusArea) return;
    cancelAnimationFrame(glide.current);
    lastHand.current = performance.now();
    // 气泡外落手先收起。轻点不跳读，拖动、长按查字和落笔仍交给这次手势。
    const r = readNow.current.read;
    const dismiss = r?.reader?.open === true || r?.dismiss === true;
    if (dismiss && page) onReader?.(page.id);
    // 目录上笔、鼠标都当手指(只滚和点一项)
    if (!tocNow.current.on && isPen(e)) {
      // 笔:写画(开放了圈、画);点一下当轻点
      if (questions.length) cancelBookTap();
      touchId.current = null; gesture.current = null;
      if (pen.current) cancelPen();
      capturePencil(e);
      const p = toScene(e.clientX, e.clientY);
      setDrawing(true);
      const contact = { pointer: e.pointerId, surface: e.currentTarget };
      if (pencil.erasing && notebook && svg.current) {
        const rub = bookRub(notebook, p[1], ink.current, svg.current);
        pen.current = { ...contact, rub };
        rubAt(rub, e);
        return;
      }
      const path = el('path', { d: pathD([p]), fill: 'none', stroke: KID_INK, 'stroke-width': String(KID_INK_WIDTH * 0.7), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke', opacity: '0.9' });
      const stripBox = latestStrip.current?.lay.rect;
      const onStrip = stripBox && p[0] >= stripBox[0] && p[0] <= stripBox[2] && p[1] >= stripBox[1] && p[1] <= stripBox[3];
      const ok = canMark && inkHere(onStrip && strip ? (strip.box[1] + strip.box[3]) / 2 : p[1]);
      if (ok) { svg.current?.querySelector('.bk-writing')?.append(path); unpickHere(true); if (padCell.current) closePad(true); }
      const eligible = page?.kind === 'book' ? page.layout !== 'prose' && page.title !== BOOK_TOC :
        page?.kind === 'workbook' && ['数学', '科学'].includes(geo.current?.workbookSubject ?? '');
      const ringPage = ok && eligible && !onStrip && !open.some((o) => PEN_ASKS.includes(o)) ? page!.id : null;
      pen.current = { ...contact, pts: [p], el: path, x0: e.clientX, y0: e.clientY, dismiss, ok, ringPage };
      return;
    }
    // 笔在纸上:别的手(手掌)不算;孩子的窗不两指缩放,第二根手指不算
    if (pen.current || touchId.current !== null) return;
    try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* 同上 */ }
    touchId.current = e.pointerId;
    gesture.current = { kind: 'tap', dismiss, x0: e.clientX, y0: e.clientY, cam0: { ...cam.current } };
    trail.current = [];
    // 按住一会儿还没滚起来:能写的格铺上那一格,不然点读的那一截描一圈,不然写了念法的那一块铺一层
    if (!tocNow.current.on) {
      window.clearTimeout(cellPressTimer.current);
      cellPressTimer.current = window.setTimeout(() => {
        const g = gesture.current;
        if (g?.kind !== 'tap' || touchId.current === null) return;
        const [sx, sy] = toScene(g.x0, g.y0);
        const c = cellAt(sx, sy);
        if (c) { cellHint(c, 'press'); return; }
        const h = clauseAt(g.x0, g.y0);
        if (h) { readPressShow(h); return; }
        const z = zoneAt(sx, sy);
        if (z) zoneHint(z, 'press');
      }, TOC_PRESS_MS);
      // 长按:到时候还按着、没滚起来,就点那个字(那一截的圈换成这个字)
      longFired.current = false;
      window.clearTimeout(longTimer.current);
      longTimer.current = window.setTimeout(() => { const g = gesture.current; if (g?.kind !== 'tap' || touchId.current === null) return; if (longPick(g.x0, g.y0)) longFired.current = true; }, LONG_MS);
    }
    // 目录:按住一会儿还没滚起来,铺上按着的那一项
    if (tocNow.current.on && !tocGoing.current) {
      window.clearTimeout(tocPressTimer.current);
      tocPressTimer.current = window.setTimeout(() => { const g = gesture.current; const a = g?.kind === 'tap' && touchId.current !== null ? tocAt(g.x0, g.y0) : null; if (a) tocShow(a, 'press'); }, TOC_PRESS_MS);
    }
  };
  const move = (e: React.PointerEvent): void => {
    if (readonly) return;
    // 目录:鼠标、悬着的笔(没按下)移到哪一项上就浅浅铺一层
    if (tocNow.current.on && e.pointerType !== 'touch' && touchId.current !== e.pointerId && !pen.current) {
      if (tocGoing.current) return;
      const a = e.buttons ? null : tocAt(e.clientX, e.clientY);
      if (a && (tocShown.current?.title !== a.title || tocShown.current.mode !== 'hover')) tocShow(a, 'hover');
      else if (!a && tocShown.current?.mode === 'hover') tocShow(null, 'hover');
      return;
    }
    // 能写的格:鼠标、悬着的笔(没按下)移上去浅浅铺一层
    if (e.pointerType !== 'touch' && !e.buttons && !pen.current && touchId.current !== e.pointerId) {
      const [sx, sy] = toScene(e.clientX, e.clientY);
      const c = cellAt(sx, sy);
      if (c) cellHint(c, 'hover'); else if (cellHinted.current?.mode === 'hover') cellHint(null, 'hover');
      // 点读一块:悬着的那一块浅浅铺一层(按着的那块不动)
      if (zoneHinted.current?.mode !== 'press') {
        const z = c ? null : zoneAt(sx, sy);
        zoneHint(z?.quiet ? null : z, 'hover');
      }
    }
    // 手指按着的那一格、那一块:滚起来就拿掉
    if (cellHinted.current?.mode === 'press' && gesture.current?.kind !== 'tap') cellHint(null, 'press');
    if (zoneHinted.current?.mode === 'press' && gesture.current?.kind !== 'tap') zoneHint(null, 'press');
    if (readPress.current && gesture.current?.kind !== 'tap') { window.clearTimeout(readPressTimer.current); readPressShow(null); }
    const p = pen.current;
    if (p && e.pointerId === p.pointer) {
      if ('rub' in p) { rubAt(p.rub, e); return; }
      if (!p.ok) return;
      const q = toScene(e.clientX, e.clientY);
      const last = p.pts[p.pts.length - 1];
      if (Math.hypot(q[0] - last[0], q[1] - last[1]) * cam.current.s < INK_STEP_PX) return;
      p.pts.push(q);
      p.el.setAttribute('d', pathD(p.pts));
      return;
    }
    if (touchId.current !== e.pointerId) return;
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (g.kind === 'tap' && Math.hypot(dx, dy) < TAP_PX) return;
    // 只在越过轻点范围时决定方向。手指滑过字行仍然只移镜头，竖滚途中也不改成推拉。
    if (g.kind === 'tap' && landscape.current && e.isPrimary && !longFired.current && zoom.current === 1 &&
        !latestStrip.current && Math.abs(dx) > Math.abs(dy) * 1.6) {
      const [x, y] = toScene(g.x0, g.y0);
      g.slide = landscape.current.begin(x, y, g.cam0.s, readParts.current);
      if (g.slide) g.kind = 'landscape';
    }
    if (g.kind === 'landscape') { g.slide?.(dx); return; }
    // 滚起来了:不是点,按着的那一项拿掉
    if (g.kind === 'tap' && tocNow.current.on) { window.clearTimeout(tocPressTimer.current); if (!tocGoing.current) tocShow(null, 'press'); }
    g.kind = 'pan';
    moved.current = true;
    trail.current = [...trail.current, { t: performance.now(), x: e.clientX, y: e.clientY }].filter((p, _, all) => all[all.length - 1].t - p.t <= 100);
    camTo.current = undefined;
    cam.current = clamp({ ...g.cam0, cx: g.cam0.cx - dx / g.cam0.s, cy: g.cam0.cy - dy / g.cam0.s });
    apply();
  };
  const up = (e: React.PointerEvent): void => {
    const p = pen.current;
    if (p && e.pointerId === p.pointer) {
      if ('rub' in p) {
        const { rub } = p;
        if (e.type !== 'pointerup' || !pencil.erasing || rub.ink !== ink.current || rub.page !== notebook?.id) {
          cancelPen(); settled(); return;
        }
        rubAt(rub, e);
        pencil.lift();
        pen.current = null;
        setDrawing(false);
        const removed = rub.removed();
        if (removed.length) {
          const gone = new Set(removed);
          ink.current = ink.current.filter(line => !gone.has(line));
          paintInk();
          onEditInk?.(rub.page, rub.target, 'erase', removed);
        }
        settled(); return;
      }
      if (original && e.type !== 'pointerup') { cancelPen(); settled(); return; }
      pen.current = null;
      setDrawing(false);
      p.el.remove();
      // 互动题上从落笔处判定手势。达到采样距离就是一笔，短划的末端碰到空格也不开答卷。
      const exercise = onExercise(...p.pts[0], 'ink');
      const distance = Math.hypot(e.clientX - p.x0, e.clientY - p.y0);
      const tiny = exercise ? distance < INK_STEP_PX && p.pts.length === 1 : distance < TAP_PX && p.pts.length < 6;
      if (tiny || !p.ok) {
        if (tiny && p.dismiss) dismissTap(e);
        else if (tiny && e.type === 'pointerup') tap(exercise ? p.x0 : e.clientX, exercise ? p.y0 : e.clientY, e.pointerType === 'pen');
        settled(); return;
      }
      if (exercise && p.pts.length === 1 && e.type === 'pointerup') p.pts.push(toScene(e.clientX, e.clientY));
      // 讲解纸上的涂画只随这次演示显示，不能写到底下那道题里。
      if (p.temporary) { p.temporary.append(p.el); settled(); return; }
      const step = Math.ceil(p.pts.length / LESSON_INK_POINTS);
      const pts = p.pts.filter((_, i) => i % step === 0 || i === p.pts.length - 1).slice(-LESSON_INK_POINTS).map(([x, y]) => [Math.round(x), Math.round(y)] as [number, number]);
      // 落在开着的白纸条上(中点在白纸条里):跟着白纸条
      const st = latestStrip.current;
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
      if (st && mx >= st.lay.rect[0] && mx <= st.lay.rect[2] && my >= st.lay.rect[1] && my <= st.lay.rect[3]) {
        sInk.current = [...sInk.current, pts];
        paintStrip();
        onStroke(pts, st.key);
      } else {
        const space = geo.current?.hw?.space;
        const onPhoto = space && pts[0][1] >= space.after + space.height ? pts.map(([x, y]): [number, number] => [x, Math.round(y - space.height)]) : pts;
        ink.current = [...ink.current, onPhoto];
        paintInk();
        const ring = e.type === 'pointerup' && p.ringPage && p.ringPage === latest.current.at ? recognize(pts) : undefined;
        onStroke(onPhoto, undefined, ring);
      }
      settled();
      return;
    }
    if (touchId.current !== e.pointerId) return;
    touchId.current = null;
    const g = gesture.current;
    gesture.current = null;
    window.clearTimeout(cellPressTimer.current);
    if (cellHinted.current?.mode === 'press') cellHint(null, 'press');
    if (zoneHinted.current?.mode === 'press') zoneHint(null, 'press');
    window.clearTimeout(readPressTimer.current);
    window.clearTimeout(longTimer.current);
    if (readPress.current) readPressShow(null);
    // 长按点中了字:松手不再算轻点(卡留着)
    const long = longFired.current;
    longFired.current = false;
    if (long) { /* 长按了一个字 */ }
    else if (g?.kind === 'tap' && g.dismiss) dismissTap(e);
    else if (g?.kind === 'tap' && e.type === 'pointerup' && nextHit(e.clientX, e.clientY)) { /* 翻到下一课 */ }
    // 目录不等双击:点一下就是点一项;别的等一下看是不是双击
    else if (g?.kind === 'tap' && e.type === 'pointerup') { if (tocNow.current.on) tocTap(e.clientX, e.clientY); else fingerTap(e.clientX, e.clientY); }
    else if (tocNow.current.on && !tocGoing.current) { window.clearTimeout(tocPressTimer.current); tocShow(null, 'press'); }
    if (g?.kind === 'pan' && e.type === 'pointerup' && fling()) return;
    settled();
  };
  /** 鼠标、笔离开了课本:悬着铺的那一项拿掉 */
  const leave = (): void => { if (tocShown.current?.mode === 'hover') tocShow(null, 'hover'); if (cellHinted.current?.mode === 'hover') cellHint(null, 'hover'); if (zoneHinted.current?.mode === 'hover') zoneHint(null, 'hover'); };
  /** 孩子用滚轮挪窗，两倍时也能横滚。 */
  const wheel = (e: React.WheelEvent): void => {
    if (readonly || phase !== 'ready' || focusArea || e.ctrlKey) return;
    lastHand.current = performance.now();
    leave();
    cancelAnimationFrame(glide.current);
    const c = cam.current;
    camTo.current = undefined;
    cam.current = clamp({ ...c, cx: c.cx + e.deltaX / c.s, cy: c.cy + e.deltaY / c.s });
    moved.current = true;
    apply();
    window.clearTimeout(wheelTimer.current);
    wheelTimer.current = window.setTimeout(settled, 200);
  };
  const wheelTimer = useRef(0);

  const wipe = useCallback(() => {
    if (readonly || (!ink.current.length && !sInk.current.length)) return;
    const p = lessonPage(latest.current);
    if (p?.kind !== 'book' || !p.notebook) ink.current = [];
    sInk.current = [];
    paintInk();
    paintStrip();
    onWipe();
    scheduleShot();
  }, [readonly, paintInk, paintStrip, onWipe]);

  return {
    writing,
    notebook, rubClick, pencil, isPen, down, move, up, cancelPen, leave, wheel, original, hasInk,
    originalRestore, wipe, sheetInk
  };
}
