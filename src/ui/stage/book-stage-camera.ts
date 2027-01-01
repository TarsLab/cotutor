/** 课页的坐标、取景、跟随和停稳上报。挪窗只移动整张纸，移窗时补画哪些页、停下后何时交窗图由舞台安排。 */
import { captureBottom, captureHeight, frameBox, sourceKey, type Box, type HwGeo } from './book-geometry.ts';
import { el } from './book-annotations.ts';
import { useRef } from 'react';
import { BOOK_W, bookRows, bookPageAt } from '../../chalk/index.ts';
import { lessonPage } from '../../board/lesson.ts';
import { restorePhotoY } from '../../board/photo-strip.ts';
import { type Cam, NEXT_H, LOOK_TOP_PX, GLIDE_MS } from './book-stage-scene.ts';
import type { BookCanvas, BookContacts, BookNavigation, BookScene, BookStageProps } from './book-stage-scene.ts';

/** 停下来多久才算挪完(报给老师、重画清楚的那一块) */
const SETTLE_MS = 700;
/** 白纸条开着时窗口里至少留几成给白纸条 */
const STRIP_SHOW = 0.45;

/** 照片上新圈的字和新写的末行要在底部字幕上方。 */
const LOOK_BOTTOM_PX = 86;
/** 「看」刷荧光:窗滚过去以后开始(ms);一行刷多久;下一行晚多少;行多了所有行刷完也不超过多久;刷完停多久;淡掉多久;
 *  字行等多久还没来就整块铺(ms);字行往外宽出多少(场景单位:左右、上下) */
const LOOK_DELAY_MS = 250, LOOK_SWEEP_MS = 320, LOOK_STEP_MS = 140, LOOK_SPAN_MS = 1200, LOOK_HOLD_MS = 1900, LOOK_FADE_MS = 700, LOOK_WAIT_MS = 2000;
const LOOK_PAD: [number, number] = [5, 3.5];

const ease = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export function useBookCamera({
  props: { readonly, avatar, onDay, onPickAt, onHanziAt, onReadWindow, onView },
  scene: { geo, latest, latestStrip, page, geoKey },
  canvas: { view, landscape, paper, svg },
  nav: { nextNow, readNow },
  contacts: { picked },
}: {
  props: Pick<BookStageProps, 'readonly' | 'avatar' | 'onDay' | 'onPickAt' | 'onHanziAt' | 'onReadWindow'
    | 'onView'>;
  scene: Pick<BookScene, 'geo' | 'latest' | 'latestStrip' | 'page' | 'geoKey'>;
  canvas: Pick<BookCanvas, 'view' | 'landscape' | 'paper' | 'svg'>;
  nav: Pick<BookNavigation, 'nextNow' | 'readNow'>;
  contacts: Pick<BookContacts, 'picked'>;
}, events: { drawNear(): void; scheduleSharp(): void; peek(onlyChanged?: boolean): void; checkDesk(): void }) {
  const { drawNear, scheduleSharp, peek, checkDesk } = events;
  const cam = useRef<Cam>({ cx: BOOK_W / 2, cy: 400, s: 1 });
  const glide = useRef(0);
  const moved = useRef(false);
  const squareFocus = useRef<number>();
  /** 窗的大小:页宽铺满(1)、两倍(2) */
  const zoom = useRef<1 | 2>(1);
  /** 孩子手上动着的时候记着老师最后指的地方，手停了再去。 */
  const pendingFrame = useRef<{ box: Box; rows?: Box[]; card?: { first: boolean }; kind?: 'marks' | 'strip' } | null>(null);
  /** 移过窗的那一次「看」(look.n):同一次不再移 */
  const lookedN = useRef(-1);

  // ---- 窗 ----
  /** 窗的大小(CSS 像素) */
  const vsize = (): [number, number] => { const r = view.current?.getBoundingClientRect(); return [r?.width || 1, r?.height || 1]; };
  const viewScale = (vw: number) => (vw / BOOK_W) * zoom.current;
  /** 孩子翻页时窗宽由缩放档决定，边缘贴在书页内。 */
  const clamp = (c: Cam): Cam => {
    const [vw, vh] = vsize();
    const s = viewScale(vw);
    const g = geo.current;
    const h = squareFocus.current !== undefined ? squareFocus.current + vh / s : g?.hw ? captureBottom(g.hw, vh, s) : (g?.height ?? BOOK_W) + (nextNow.current ? NEXT_H : 0) + deskHeight.current / s;
    const hw = vw / 2 / s, hh = vh / 2 / s, top = g?.hw?.origin ?? 0;
    return { s, cx: hw * 2 >= BOOK_W ? BOOK_W / 2 : Math.min(BOOK_W - hw, Math.max(hw, c.cx)), cy: hh * 2 >= h - top ? top + hh : Math.min(h - hh, Math.max(top + hh, c.cy)) };
  };
  /** 窗现在看着的那一块(场景坐标) */
  const viewBox = (c = cam.current): Box => { const [vw, vh] = vsize(); return [c.cx - vw / 2 / c.s, c.cy - vh / 2 / c.s, c.cx + vw / 2 / c.s, c.cy + vh / 2 / c.s]; };
  // 横屏读到正文时同时看见诗句和楼顶。只在进入该分镜、转屏时取景，放大或自己滚动仍可自由看。
  const landscapeCam = (resume = false): Cam | undefined => {
    if (zoom.current !== 1) return;
    const center = landscape.current?.observation(resume);
    if (center !== undefined) return clamp({ ...cam.current, cy:center });
    const band = landscape.current?.framing();
    if (!band) return;
    const [w, h] = vsize(), [top, bottom] = band, s = viewScale(w);
    if (w <= h || (bottom - top) * s > h || cam.current.cy > bottom) return;
    // 给页顶一排按钮留出空间，不压住第一句的拼音。
    return clamp({ ...cam.current, cy: Math.min((top + bottom) / 2, top + (h / 2 - 64) / s) });
  };
  const apply = (): void => {
    const [vw, vh] = vsize();
    const c = cam.current;
    if (paper.current) {
      const style = paper.current.style, hw = geo.current?.hw;
      style.transform = `translate(${vw / 2 - c.cx * c.s}px, ${vh / 2 - c.cy * c.s}px) scale(${c.s})`;
      style.setProperty('--inv', String(1 / c.s));
      if (hw && !hw.hasCards) {
        style.setProperty('--bk-capture-h', `${captureHeight(hw, vh, c.s)}px`);
        if (hw.more) style.setProperty('--bk-capture-x', `${c.cx}px`);
      }
    }
    drawNear();
    dayNow();
    if (geo.current?.pdf) peek(true);
    // 点中的那个字跟着窗:卡贴着它走,出了窗就收
    if (picked.current) { const at = screenOf(picked.current); if (at) pickAtRef.current?.(at); else unpickHere(true); }
    hanziTell();
  };
  /** 老师写的田字格贴着的那一处此刻在屏幕上哪:变了才告诉页面 */
  const hanziTell = (): void => {
    const hz = latest.current.hanzi;
    if (!hz) { hanziSaid.current = ''; return; }
    const at = hz.box ? screenOf(hz.box) : null;
    const key = JSON.stringify([hz.n, at]);
    if (key === hanziSaid.current) return;
    hanziSaid.current = key;
    hanziAtRef.current?.(hz.n, at);
  };
  /** 一块(场景坐标)此刻在屏幕上的框(舞台 iframe 里的 CSS 像素);整块都在窗外 = null */
  const screenOf = (b: Box): Box | null => {
    const v = view.current;
    if (!v) return null;
    const r = v.getBoundingClientRect(), c = cam.current;
    const x = (sx: number): number => r.left + r.width / 2 + (sx - c.cx) * c.s, y = (sy: number): number => r.top + r.height / 2 + (sy - c.cy) * c.s;
    const out: Box = [x(b[0]), y(b[1]), x(b[2]), y(b[3])];
    return out[2] < r.left || out[0] > r.right || out[3] < r.top || out[1] > r.bottom ? null : out.map((n) => Math.round(n)) as Box;
  };
  /** 白板占了窗底多高(CSS 像素),没开是 0 */
  const deskHeight = useRef(0);
  /** 不再跟着点中的那个字;tell = 告诉页面收卡(页面自己收的不用再说) */
  const unpickHere = (tell: boolean): void => {
    if (!picked.current) return;
    picked.current = null;
    svg.current?.querySelector('.bk-hl .bk-hit')?.remove();
    if (tell) pickAtRef.current?.(null);
  };

  /** 录像照记录的窗还原中心与倍率。孩子续课时回到记录的位置。 */
  const camFor = (b: Box): Cam => {
    const [vw, vh] = vsize();
    const w = b[2] - b[0], h = b[3] - b[1];
    if (w <= 0 || h <= 0) return clamp(cam.current);
    const cy = restorePhotoY((b[1] + b[3]) / 2, latest.current.viewSpace ?? null, geo.current?.hw?.space ?? null);
    const c = { cx: (b[0] + b[2]) / 2, cy, s: Math.min(vw / w, vh / h) };
    return readonly ? c : clamp(c);
  };
  /** 老师的「看」:窗大小不变,滚到那一块——放得下就摆在窗中间,放不下就块顶贴着窗顶(让过顶栏) */
  const lookAt = (b: Box): Cam => {
    const [vw, vh] = vsize();
    const s = viewScale(vw);
    const fits = (b[3] - b[1]) * s <= vh - LOOK_TOP_PX * 2;
    return clamp({ s, cx: (b[0] + b[2]) / 2, cy: fits ? (b[1] + b[3]) / 2 : b[1] - LOOK_TOP_PX / s + vh / 2 / s });
  };
  /** 新卡在窗里就留在原处。手机第一张先放大，此后的新卡和重问都沿用手选的倍率。 */
  const voiceAvatar = useRef(avatar);
  voiceAvatar.current = avatar;
  const focusCam = (box: Box, first: boolean, bottomPad = 0): Cam => {
    const [vw, vh] = vsize();
    const phoneFirst = first && Math.min(vw, vh) < 600;
    if (phoneFirst) zoom.current = 2;
    let c = clamp(cam.current), visible = viewBox(c);
    if (phoneFirst || box[0] < visible[0] || box[2] > visible[2] || box[1] < visible[1] + LOOK_TOP_PX / c.s || box[3] > visible[3] - bottomPad / c.s) {
      c = lookAt(box); visible = viewBox(c);
    }
    const avatar = voiceAvatar.current;
    if (!avatar) return c;
    const left = visible[0] + avatar[0] * vw / c.s, right = visible[0] + avatar[2] * vw / c.s;
    const top = visible[1] + avatar[1] * vh / c.s, bottom = visible[1] + avatar[3] * vh / c.s;
    if (box[0] >= right || box[2] <= left || box[1] >= bottom || box[3] <= top) return c;
    const pad = 8 / c.s;
    const shifts = [box[3] - top + pad, box[1] - bottom - pad].sort((a, b) => Math.abs(a) - Math.abs(b));
    for (const dy of shifts) {
      const candidate = clamp({ ...c, cy: c.cy + dy });
      if (bottomPad && (box[1] < visible[1] + dy + LOOK_TOP_PX / c.s || box[3] > visible[3] + dy - bottomPad / c.s)) continue;
      if (Math.abs(candidate.cy - c.cy - dy) < 1) return candidate;
    }
    return c;
  };
  const goCard = (box: Box, first: boolean): void => {
    moveTo(focusCam(box, first), true);
    moved.current = true;
    settled();
  };
  /** 老师「看」的那一块等着刷荧光:rows = 服务端找好的字行(look.rows);没给就照框(老师给的原框,不是留了边的 frameBox)在文字层里挑,字行还没到就先记着,到了(或等不到)再刷 */
  const looking = useRef<{ box: Box; rows?: Box[]; timer: number } | null>(null);
  const lookAnim = useRef(0);
  const flashLook = (b: Box, given?: Box[]): void => {
    if (readonly) return;
    if (looking.current) window.clearTimeout(looking.current.timer);
    looking.current = { box: b, ...(given?.length ? { rows: given } : {}), timer: window.setTimeout(() => paintLook(true), LOOK_WAIT_MS) };
    paintLook(false);
  };
  /** 刷荧光:块里的字行一行一行从左往右刷过去(行多了总共也不超过 LOOK_SPAN_MS),停一会儿淡掉;没有字行(白纸、没认出字)整块铺一层淡的。force = 不等字行了 */
  const paintLook = (force: boolean): void => {
    const L = looking.current, g = geo.current;
    const hl = svg.current?.querySelector('.bk-hl');
    if (!L || !g || !hl) return;
    const rows = L.rows ?? bookRows(g.lines, g.sheets, L.box);
    if (!rows.length && !force && !g.linesDone) return;
    window.clearTimeout(L.timer);
    looking.current = null;
    cancelAnimationFrame(lookAnim.current);
    hl.querySelector('.bk-look')?.remove();
    const wash = !rows.length;
    const grp = el('g', { class: wash ? 'bk-look bk-look-wash' : 'bk-look' });
    const boxes = wash ? [L.box] : rows.map((r): Box => [r[0] - LOOK_PAD[0], r[1] - LOOK_PAD[1], r[2] + LOOK_PAD[0], r[3] + LOOK_PAD[1]]);
    const rects = boxes.map((r) => { const e = el('rect', { x: String(r[0]), y: String(r[1]), width: '0', height: String(Math.max(4, r[3] - r[1])), rx: '6' }); grp.append(e); return { e, w: Math.max(4, r[2] - r[0]) }; });
    hl.append(grp);
    const still = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const sweep = wash || still ? 0 : LOOK_SWEEP_MS;
    const step = wash || still || rects.length < 2 ? 0 : Math.min(LOOK_STEP_MS, (LOOK_SPAN_MS - LOOK_SWEEP_MS) / (rects.length - 1));
    const fadeAt = (rects.length - 1) * step + sweep + LOOK_HOLD_MS;
    const t0 = performance.now() + LOOK_DELAY_MS;
    const tick = (now: number): void => {
      if (!grp.isConnected) return;
      const t = now - t0;
      rects.forEach(({ e, w }, i) => { const k = sweep ? Math.min(1, Math.max(0, (t - i * step) / sweep)) : t >= 0 ? 1 : 0; e.setAttribute('width', String(w * (1 - (1 - k) ** 3))); });
      grp.setAttribute('opacity', String(Math.min(1, Math.max(0, 1 - (t - fadeAt) / LOOK_FADE_MS))));
      if (t < fadeAt + LOOK_FADE_MS) lookAnim.current = requestAnimationFrame(tick);
      else grp.remove();
    };
    lookAnim.current = requestAnimationFrame(tick);
  };
  /** 窗去老师看的那一块(frame = 留了边的,窗照它摆)、刷荧光(raw = 老师给的原框) */
  const goLook = (frame: Box, raw: Box, rows?: Box[]): void => { moveTo(lookAt(frame), true); flashLook(raw, rows); };
  /** 照片可能比窗高得多，整张的「看」只露出页顶。圈词时按词框带过去，给顶栏和字幕留位置。 */
  const goMarks = (box: Box): void => {
    const [vw, vh] = vsize();
    const s = cam.current.s;
    if ((box[2] - box[0]) * s > vw || (box[3] - box[1]) * s > vh - LOOK_TOP_PX - LOOK_BOTTOM_PX) zoom.current = 1;
    const to = focusCam(box, false, LOOK_BOTTOM_PX);
    if (to.s === s && to.cx === cam.current.cx && to.cy === cam.current.cy) return;
    moveTo(to, !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    reportMove();
  };
  /**
   * 白纸条开着:题目顶着窗口最上面,下面是白纸条;题目太高(带一大幅图),白纸条剩不下窗口的 STRIP_SHOW 就往下挪,
   * 让白纸条从窗口中间偏上开始(题目上面那截滚出去,孩子要看再往回拖)
   */
  const goStrip = (q: Box): void => {
    const [vw, vh] = vsize();
    const slots = geo.current?.hw && latestStrip.current?.lay.slots;
    const writing = slots && slots.at(-1)?.item.kind === 'write' ? slots : null;
    // 两倍看题时也要看得全英文问答。字条继续加长时跟到新写的末行。
    if (writing?.some(slot => slot.box[0] < BOOK_W / 4 || slot.box[2] > BOOK_W * 3 / 4)) zoom.current = 1;
    const s = (vw / BOOK_W) * zoom.current;
    const top = LOOK_TOP_PX / s, win = vh / s;
    // 一次交来的答案从第一题开始看。普通板书照旧跟到新写的末行。
    const written = (writing?.at(-1)?.column ? writing[0] : writing?.at(-1))?.box[3];
    const y0 = Math.max(q[1] - top, q[3] - win + win * STRIP_SHOW, written ? written + LOOK_BOTTOM_PX / s - win : -Infinity);
    moveTo(clamp({ s, cx: BOOK_W / 2, cy: y0 + win / 2 }), !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (writing && !readonly) reportMove();
    flashLook(q);
  };
  /** 老师没写「看」:页宽铺满窗、第一页的顶贴着窗顶(2026-11-14:原来整页塞进窗,横屏两边各空一大块;顶栏浮在上面,不占地方) */
  const pageTop = (startY = 0): Cam => {
    const [vw, vh] = vsize();
    const s = vw / BOOK_W;
    return clamp({ s, cx: BOOK_W / 2, cy: Math.max(0, startY - LOOK_TOP_PX / s) + vh / 2 / s });
  };
  /** 进门页宽铺满，首拍白纸从半屏开始，较短的续拍区由 clamp 贴底。 */
  const hwStart = (hw: HwGeo): Cam => {
    const [vw] = vsize();
    return clamp({ s: vw / BOOK_W, cx: BOOK_W / 2, cy: hw.tail });
  };
  /** 按窗中央报告课件与练习册的页号、作业本的日期。手机竖屏能露出今天的白纸，中央可能仍在前一天。 */
  const dayTold = useRef('');
  const dayNow = (): void => {
    const g = geo.current, hw = g?.hw, p = lessonPage(latest.current);
    if (g && (p?.kind === 'courseware' || p?.kind === 'workbook') && g.key === sourceKey(p, 0)) {
      const n = String(bookPageAt(g.sheets, cam.current.cy));
      if (dayTold.current !== p.id + n) { dayTold.current = p.id + n; onDayRef.current?.(n, []); }
      return;
    }
    if (readonly || !g || !hw || p?.kind !== 'photo' || g.key !== sourceKey(p, 0)) return;
    const cy = cam.current.cy, [, vh] = vsize(), half = vh / 2 / cam.current.s;
    let d = hw.days[0]?.day ?? hw.today;
    for (const x of hw.days) if (x.top <= cy) d = x.day;
    if (hw.tail <= cy + half * 0.5) d = hw.today;
    const visible = g.sheets.filter((sh) => sh.top < cy + half && sh.top + sh.height > cy - half).map((sh) => p.photos[sh.n - 1].src);
    const older = !readonly && moved.current && cy - half <= hw.origin + 1 ? p.older : undefined;
    const key = JSON.stringify([d, visible, older]);
    if (key !== dayTold.current) { dayTold.current = key; onDayRef.current?.(d, visible, older); }
  };
  const onDayRef = useRef(onDay);
  onDayRef.current = onDay;
  /** 上一次是程序把窗挪到了哪。孩子自己一动就清掉 */
  const camTo = useRef<Cam>();
  const moveTo = (to: Cam, animate: boolean): void => {
    cancelAnimationFrame(glide.current);
    camTo.current = to;
    // 开收卷直接就位，不为判断动画距离再量一次视窗。
    const current = cam.current;
    if (!animate || Math.abs(to.cy - current.cy) * Math.min(current.s, to.s) > vsize()[1] * 3) {
      cam.current = to; apply(); scheduleSharp(); checkDesk(); return;
    }
    const from = { ...current };
    const t0 = performance.now();
    const tick = (now: number): void => {
      const x = Math.min(1, (now - t0) / GLIDE_MS), k = ease(x);
      // 倍数按比例插(放大缩小看着匀)
      cam.current = { cx: from.cx + (to.cx - from.cx) * k, cy: from.cy + (to.cy - from.cy) * k, s: from.s * Math.pow(to.s / from.s, k) };
      apply();
      if (x < 1) glide.current = requestAnimationFrame(tick); else { scheduleSharp(); checkDesk(); }
    };
    glide.current = requestAnimationFrame(tick);
  };
  const pickAtRef = useRef(onPickAt);
  pickAtRef.current = onPickAt;
  const hanziAtRef = useRef(onHanziAt);
  hanziAtRef.current = onHanziAt;
  /** 上一次告诉页面的老师田字格贴在哪(没变不再说) */
  const hanziSaid = useRef('');

  const toScene = (x: number, y: number): [number, number] => {
    const r = view.current!.getBoundingClientRect();
    const [vw, vh] = [r.width, r.height];
    const c = cam.current;
    return [(x - r.left - vw / 2) / c.s + c.cx, (y - r.top - vh / 2) / c.s + c.cy];
  };
  /** 挪完了:等一下再报(连着挪就只报最后一次),顺手把窗里那块画清楚;手上动着时老师要看的那块这时去 */
  const settled = (): void => {
    scheduleSharp();
    if (pendingFrame.current && geo.current) {
      const f = pendingFrame.current;
      pendingFrame.current = null;
      if (f.kind === 'strip') goStrip(f.box);
      else if (f.kind === 'marks') goMarks(f.box);
      else if (f.card) goCard(f.box, f.card.first);
      else goLook(frameBox(f.box, geo.current.sheets), f.box, f.rows);
    }
    checkDesk();
    if (!moved.current) return;
    moved.current = false;
    if (!readonly && readNow.current.on && page?.kind === 'book' && page.layout === 'prose' && geo.current?.key === geoKey) {
      onReadWindow?.(page.id, viewBox());
    }
    reportMove();
  };
  const reportMove = (): void => {
    window.clearTimeout(reportTimer.current);
    reportTimer.current = window.setTimeout(() => {
      const g = geo.current;
      if (!g) return;
      onView?.(viewBox().map(Math.round) as Box, g.hw?.space ?? undefined, g.bookPage);
    }, SETTLE_MS);
  };
  const reportTimer = useRef(0);

  return {
    cam, zoom, moved, glide, squareFocus, pendingFrame, lookedN,
    deskHeight, vsize, camTo, clamp, moveTo, screenOf, unpickHere, viewBox, settled, reportTimer, dayTold,
    camFor, focusCam, lookAt, hwStart, pageTop, apply, flashLook, paintLook, goStrip, goMarks, goCard, goLook,
    hanziTell, viewScale, landscapeCam, toScene
  };
}

export type BookCamera = ReturnType<typeof useBookCamera>;
