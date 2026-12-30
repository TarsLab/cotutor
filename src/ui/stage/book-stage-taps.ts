/** 课页的触点分派和手指导航。轻点需等双击窗口，长按和笔尖另行命中，拖动松手后按末段速度滑行。 */
import { overlaps, type Box } from './book-geometry.ts';
import { el } from './book-annotations.ts';
import { useRef } from 'react';
import { bookPick, readTitleAt } from '../../chalk/index.ts';
import { lessonPage, photoDay } from '../../board/lesson.ts';
import { proseBlank } from './book-prose.tsx';
import { TAP_PX } from './book-stage-scene.ts';
import type { BookCanvas, BookContacts, BookDesk, BookNavigation, BookScene, BookStageProps } from './book-stage-scene.ts';
import type { BookCamera } from './book-stage-camera.ts';
import type { BookAnswers, BookPractice } from './book-stage-answers.ts';
import type { BookCells } from './book-stage-cells.ts';
import type { BookReading } from './book-stage-reading.ts';

/** 两下轻点隔多久以内算双击 */
const DOUBLE_MS = 280;
/** 松手时快过这个(像素 / 毫秒)才带惯性;每 16 毫秒剩多少 */
const FLING_MIN = 0.25;
const FLING_KEEP = 0.95;

export function useBookTaps({
  props: { onCapture, next, onOpen, onPick, readonly, onTurn, onReveal, onReader },
  scene: { geo, latest, page, partsReady },
  canvas: { paper, svg, view },
  nav: { tocNow, nextNow, nextEl, canLong, taskOn, readNow, canPick },
  contacts: { picked, lastHand, lastTap, trail },
  desk: { padCell },
  camera: { cam, zoom, moved, glide, screenOf, toScene, unpickHere, viewScale, moveTo, clamp, settled, camTo,
    apply },
  practice: { questions, onExercise },
  cells: { cellAt, cellHinted, cellHint, closePad, cellsHere, openPad },
  reading: { readPressTimer, readParts, readPressShow, zoneHinted, zoneHint, clauseAt, readTap, zoneAt,
    zoneTap },
  answers: { focusArea, cancelBookTap, places, openProse },
}: {
  props: Pick<BookStageProps, 'onCapture' | 'next' | 'onOpen' | 'onPick' | 'readonly' | 'onTurn' | 'onReveal'
    | 'onReader'>;
  scene: Pick<BookScene, 'geo' | 'latest' | 'page' | 'partsReady'>;
  canvas: Pick<BookCanvas, 'paper' | 'svg' | 'view'>;
  nav: Pick<BookNavigation, 'tocNow' | 'nextNow' | 'nextEl' | 'canLong' | 'taskOn' | 'readNow' | 'canPick'>;
  contacts: Pick<BookContacts, 'picked' | 'lastHand' | 'lastTap' | 'trail'>;
  desk: Pick<BookDesk, 'padCell'>;
  camera: Pick<BookCamera, 'cam' | 'zoom' | 'moved' | 'glide' | 'screenOf' | 'toScene' | 'unpickHere'
    | 'viewScale' | 'moveTo' | 'clamp' | 'settled' | 'camTo' | 'apply'>;
  practice: Pick<BookPractice, 'questions' | 'onExercise'>;
  cells: Pick<BookCells, 'cellAt' | 'cellHinted' | 'cellHint' | 'closePad' | 'cellsHere' | 'openPad'>;
  reading: Pick<BookReading, 'readPressTimer' | 'readParts' | 'readPressShow' | 'zoneHinted' | 'zoneHint'
    | 'clauseAt' | 'readTap' | 'zoneAt' | 'zoneTap'>;
  answers: Pick<BookAnswers, 'focusArea' | 'cancelBookTap' | 'places' | 'openProse'>;
}) {
  /** 作业本上这一处(场景 y)能不能落笔:今天拍的照片上能;以前那天的(只看)、分割线、白纸上不能。别的页都能 */
  const inkHere = (y: number): boolean => {
    const g = geo.current, p = lessonPage(latest.current);
    if (!g?.hw || p?.kind !== 'photo' || !p.day) return true;
    const sh = g.sheets.find((x) => y >= x.top && y <= x.top + x.height);
    const ph = sh ? p.photos[sh.n - 1] : undefined;
    return Boolean(ph && photoDay(ph, p.day) === p.day);
  };
  /** 点中了作业本最后那张白纸上的「拍照」「从相册选」(同「下一课」照位置认) */
  const blankHit = (x: number, y: number): boolean => {
    for (const b of Array.from(paper.current?.querySelectorAll<HTMLElement>('.bk-blank [data-go], .bk-card-header [data-go]') ?? [])) {
      const r = b.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { onCapture?.(b.dataset.go === 'camera'); return true; }
    }
    return false;
  };
  /** 切换检查方式后，可以直接点作业页上的拍照和相册。点纸面仍只收气泡，不跳读。 */
  const dismissTap = (e: React.PointerEvent): void => {
    if (e.type === 'pointerup' && !focusArea && !tocNow.current.on && page?.kind === 'photo' && page.directAnswers)
      blankHit(e.clientX, e.clientY);
  };
  /** 点中了一课最后那一行「下一课」:告诉页面翻过去(手指按着时舞台捕获了指针,行上的点按照位置认) */
  const nextHit = (x: number, y: number): boolean => {
    const r = nextNow.current ? nextEl.current?.getBoundingClientRect() : null;
    if (!r || x < r.left || x > r.right || y < r.top || y > r.bottom || !next) return false;
    onOpen?.(next.title);
    return true;
  };
  /** 点中了一个字(长按到了、老师请着点时轻点):那个字一直标着(卡收了才拿掉),告诉页面弹卡 */
  const pickHit = (hit: { c: string; py?: string; box: Box }): void => {
    const hl = svg.current?.querySelector('.bk-hl');
    if (hl) {
      const r = el('rect', { x: String(hit.box[0] - 3), y: String(hit.box[1] - 3), width: String(hit.box[2] - hit.box[0] + 6), height: String(hit.box[3] - hit.box[1] + 6), rx: '5', class: 'bk-hit' });
      hl.querySelector('.bk-hit')?.remove();
      hl.append(r);
    }
    picked.current = hit.box;
    onPick?.(hit.c, screenOf(hit.box), hit.py);
  };
  /** 长按到了:按着的是一个字(英文是一个词)就点中它;能写的格照旧(松手开白板),标点、数字不算(松手照轻点)。true = 点中了,松手不再算轻点 */
  const longPick = (x: number, y: number): boolean => {
    if (!canLong || readonly) return false;
    const [sx, sy] = toScene(x, y);
    if (cellAt(sx, sy)) return false;
    const g = geo.current;
    const hit = g ? bookPick(g.lines, g.sheets, sx, sy) : null;
    if (!hit) return false;
    window.clearTimeout(readPressTimer.current); readPressShow(null);
    if (cellHinted.current?.mode === 'press') cellHint(null, 'press');
    if (zoneHinted.current?.mode === 'press') zoneHint(null, 'press');
    if (padCell.current) closePad();
    cancelBookTap();
    pickHit(hit);
    return true;
  };
  /** 轻点:盖住的拼音揭开 → 能写的格开白板 → (老师请着点时)点字 → 一截(读) → 写了念法的一块(念);都不是就收卡。笔不选截、不点块、不点字 */
  const tap = (x: number, y: number, byPen = false): void => {
    if (focusArea) return;
    if (nextHit(x, y) || blankHit(x, y)) return;
    const [sx, sy] = toScene(x, y);
    // 白纸条里方向盘的转钮:一下转一格(90°)
    for (const b of Array.from(svg.current?.querySelectorAll<SVGGElement>('.bk-strip .bk-turn') ?? [])) {
      const bx = Number(b.dataset.x), by = Number(b.dataset.y), br = Number(b.dataset.r);
      if (Math.hypot(sx - bx, sy - by) <= br * 1.4) { onTurn?.(b.dataset.item ?? '', (Number(b.dataset.deg) + 90) % 360); return; }
    }
    const layer = svg.current?.querySelector('.bk-teacher');
    for (const c of Array.from(layer?.querySelectorAll<SVGRectElement>('.bk-cover') ?? [])) {
      const bx = Number(c.getAttribute('x')), by = Number(c.getAttribute('y')), bw = Number(c.getAttribute('width')), bh = Number(c.getAttribute('height'));
      const pad = bh * 0.3;
      if (sx >= bx - pad && sx <= bx + bw + pad && sy >= by - pad && sy <= by + bh + pad) {
        const t = c.getAttribute('data-cover') ?? '';
        c.remove();
        onReveal?.(t);
        return;
      }
    }
    // 原书括号很小，给指尖留余量。笔尖落在空格外仍可做记号。
    const cell = cellAt(sx, sy) ?? (!byPen && questions.length > 0 && cellsHere().find(c => {
      const target = questions.find(q => q.parts.some(p => p.cells.includes(c.id)));
      if (!target) return false;
      if (!target.grid) {
        const [l, t, r, b] = c.box;
        const dx = Math.min(9, Math.max(3, (44 / cam.current.s - r + l) / 2));
        const dy = Math.min(12, Math.max(4, (44 / cam.current.s - b + t) / 2));
        return sx >= l - dx && sx <= r + dx && sy >= t - dy && sy <= b + dy;
      }
      const [l, t, r, b] = c.box, margin = Math.max(0, (44 / cam.current.s - b + t) / 2);
      return sx >= l - 16 && sx <= r + 16 && sy >= t - Math.min(13, margin) && sy <= b + margin;
    }));
    // 跟学题里的空进答卷，不单开白板
    const blank = cell && !byPen && proseBlank(places, b => overlaps(b, cell.box));
    if (blank) { openProse(blank); return; }
    if (cell) { openPad(cell); return; }
    if (padCell.current) closePad();
    // 老师请着点([[请 点]]):轻点一个字照旧点中它
    const g = geo.current;
    if (g && !partsReady && !byPen && !readonly && page?.kind === 'book' && (taskOn || readNow.current.read?.reader !== undefined)) {
      g.pendingBookTap = { x: sx, y: sy, hand: lastHand.current };
      return;
    }
    const asked = !byPen && canPick && !readonly && g ? bookPick(g.lines, g.sheets, sx, sy) : null;
    if (asked) { pickHit(asked); return; }
    if (onExercise(sx, sy, 'read')) return;
    if (!byPen && !readonly && page?.kind === 'book' && readNow.current.read?.reader !== undefined) {
      const k = readTitleAt(readParts.current, sx, sy);
      if (k !== null) { unpickHere(true); onReader?.(page.id, k); return; }
    }
    // 一截:读它(笔不选截)
    if (!byPen) { const h = clauseAt(x, y); if (h) { readTap(h.k, h.s); return; } }
    // 页上别处:开着的卡收起来;落在写了念法的块上就念它(笔不点块,照旧写画)
    unpickHere(true);
    const z = byPen ? null : zoneAt(sx, sy);
    if (z) zoneTap(z);
  };

  // 等双击期间可能刚好装好互动题。按触发时的题号和空格决定这次轻点。
  const latestTap = useRef(tap);
  latestTap.current = tap;
  /** 手指轻点:等一下看是不是双击;双击切窗的大小,不是双击就照轻点 */
  const fingerTap = (x: number, y: number): void => {
    const L = lastTap.current, now = performance.now();
    if (L && now - L.t < DOUBLE_MS && Math.hypot(x - L.x, y - L.y) < TAP_PX * 4) {
      window.clearTimeout(L.timer);
      lastTap.current = null;
      toggleZoom(x, y);
      return;
    }
    if (L) { window.clearTimeout(L.timer); tap(L.x, L.y); }
    lastTap.current = { t: now, x, y, timer: window.setTimeout(() => { lastTap.current = null; latestTap.current(x, y); }, DOUBLE_MS) };
  };
  /** 双击:页宽 ↔ 两倍,点的那一点留在手指底下 */
  const toggleZoom = (x: number, y: number): void => {
    const [ax, ay] = toScene(x, y);
    zoom.current = zoom.current === 1 ? 2 : 1;
    const r = view.current!.getBoundingClientRect();
    const s = viewScale(r.width);
    moveTo(clamp({ s, cx: ax - (x - r.left - r.width / 2) / s, cy: ay - (y - r.top - r.height / 2) / s }), true);
    moved.current = true;
    settled();
  };
  /** 松手还在动:顺着滑一段慢慢停,停了才算挪完 */
  const fling = (): boolean => {
    const tr = trail.current;
    trail.current = [];
    if (readonly || tr.length < 2) return false;
    const a = tr[0], b = tr[tr.length - 1];
    const dt = b.t - a.t;
    if (dt <= 0 || performance.now() - b.t > 80) return false;
    let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
    if (Math.hypot(vx, vy) < FLING_MIN) return false;
    let t0 = performance.now();
    const tick = (now: number): void => {
      const dt = Math.min(48, now - t0);
      t0 = now;
      const c = cam.current;
      const to = clamp({ ...c, cx: c.cx - (vx * dt) / c.s, cy: c.cy - (vy * dt) / c.s });
      // 撞到边就不再往那边走
      if (to.cx === c.cx) vx = 0;
      if (to.cy === c.cy) vy = 0;
      camTo.current = undefined;
      cam.current = to;
      apply();
      const k = Math.pow(FLING_KEEP, dt / 16);
      vx *= k; vy *= k;
      if (Math.hypot(vx, vy) > 0.02) glide.current = requestAnimationFrame(tick);
      else settled();
    };
    glide.current = requestAnimationFrame(tick);
    return true;
  };

  return { tap, inkHere, longPick, dismissTap, nextHit, fingerTap, fling };
}

export type BookTaps = ReturnType<typeof useBookTaps>;
