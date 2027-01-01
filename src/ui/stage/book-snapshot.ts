/**
 * 把舞台当前视窗合成一张图。预览保留淡记号，交给老师时只带新记号。
 * 绘制期间只读同一次调用传入的纸面、视窗和笔迹，作答格由舞台按当前课型提供。
 */
import { BOOK_W, KID_INK, KID_INK_WIDTH } from '../../chalk/index.ts';
import { ringFresh } from '../../board/lesson.ts';
import { paperOffset } from '../../board/photo-strip.ts';
import type { stripLayout } from '../../board/strip.ts';
import type { LessonPage } from '../../schema/index.ts';
import type { Box, Geo } from './book-geometry.ts';
import { answerType, dotSpots, outlinePaths, pathD, ringPath, seedOf, skeletonDraw, STRIP_FILL,
  stripType, TEACHER_INK, underPath, type StagePast } from './book-annotations.ts';
import { stripArt } from './book-strip-paper.ts';
import { drawHomeworkCard } from './homework-card.tsx';

const PAPER = '#f4f1ea';
/** 交给老师的那张图的长边 */
const SHOT_SIDE = 1024;
export type ShotOptions = { crop?: Box; rings?: NonNullable<LessonPage['kid']['rings']>; side?: number; asSeen?: boolean };

function drawCovers(ctx: CanvasRenderingContext2D, svg: SVGSVGElement | null): void {
  ctx.fillStyle = '#f1e6c8';
  for (const e of svg?.querySelectorAll<SVGRectElement>('.bk-teacher .bk-cover') ?? []) ctx.fillRect(e.x.baseVal.value, e.y.baseVal.value, e.width.baseVal.value, e.height.baseVal.value);
}

interface WindowState {
  g: Geo; view: Box; scale: number; page: LessonPage | null;
  sharp: HTMLCanvasElement | null; svg: SVGSVGElement | null;
  past?: Readonly<Record<string, StagePast>> | null;
  ink: [number, number][][]; stripInk: [number, number][][];
  strip: { key: string; lay: ReturnType<typeof stripLayout> } | null;
  drawCells(ctx: CanvasRenderingContext2D): void;
}

export function captureWindow({ g, view, scale, page, sharp, svg, past, ink, strip, stripInk, drawCells }: WindowState, type: 'image/png' | 'image/jpeg',
  { crop, asSeen, rings = page?.kid.rings ?? [], side = SHOT_SIDE }: ShotOptions) {
  let cv: HTMLCanvasElement | undefined;
  try {
    const window = view;
    const [x0, y0, x1, y1] = crop ? [Math.max(window[0], crop[0]), Math.max(window[1], crop[1]), Math.min(window[2], crop[2]), Math.min(window[3], crop[3])] : window;
    if (x0 >= x1 || y0 >= y1) return undefined;
    const k = crop ? scale * devicePixelRatio : side / Math.max(x1 - x0, y1 - y0);
    cv = document.createElement('canvas');
    cv.width = Math.round((x1 - x0) * k); cv.height = Math.round((y1 - y0) * k);
    const ctx = cv.getContext('2d');
    if (!ctx) return undefined;
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    // 不把窗外十几张大画布交给合成器再裁掉，跨页时保留与窗口相交的每一页。
    for (const sh of g.sheets) {
      if (sh.top >= y1 || sh.top + sh.height <= y0) continue;
      const b = g.base.get(sh.n);
      if (b?.width) ctx.drawImage(b, 0, sh.top, BOOK_W, sh.height);
    }
    // 窗那一块重画过的清楚的那张(盖在上面,和屏幕上一样)
    const sc = sharp;
    if (sc && sc.style.display === 'block' && sc.width) ctx.drawImage(sc, parseFloat(sc.style.left), parseFloat(sc.style.top), parseFloat(sc.style.width), parseFloat(sc.style.height));
    for (const slot of g.hw?.cards ?? []) {
      if (slot.box[1] < y1 && slot.box[3] > y0) drawHomeworkCard(ctx, slot.card, slot.content);
    }
    for (const header of g.hw?.headers ?? []) {
      if (header.top + 56 < y0 || header.top > y1) continue;
      ctx.fillStyle = '#302e29'; ctx.font = '22px "Kaiti SC",KaiTi,serif';
      ctx.fillText('问过的字', 18, header.top + 36);
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // 老师的圈、划、加点:只画新的(淡了的画进去,老师会以为还圈着)
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    if (asSeen) {
      for (const rect of svg?.querySelectorAll<SVGRectElement>('.bk-look rect, .bk-read-preview rect, .bk-say rect') ?? []) {
        ctx.globalAlpha = rect.parentElement ? Number(getComputedStyle(rect.parentElement).opacity) : 1;
        ctx.fillStyle = getComputedStyle(rect).fill;
        ctx.fillRect(rect.x.baseVal.value, rect.y.baseVal.value, rect.width.baseVal.value, rect.height.baseVal.value);
      }
    }
    ctx.fillStyle = KID_INK; ctx.strokeStyle = KID_INK; ctx.lineWidth = 2 / scale;
    for (const ring of rings) {
      const fresh = ringFresh(ring);
      if (!asSeen && !fresh) continue;
      const opacity = fresh ? 1 : 0.35;
      for (const d of outlinePaths(ring.outline)) {
        const path = new Path2D(d);
        ctx.globalAlpha = opacity * 0.08; ctx.fill(path); ctx.globalAlpha = opacity;
        if ('boxes' in ring.outline) ctx.stroke(path);
      }
    }
    ctx.strokeStyle = TEACHER_INK; ctx.fillStyle = TEACHER_INK; ctx.lineWidth = 3 / k;
    for (const mark of svg?.querySelectorAll<SVGElement>('.bk-teacher .bk-mark:not(.bk-gone)') ?? []) {
      if (!asSeen && mark.classList.contains('bk-old')) continue;
      ctx.globalAlpha = asSeen ? Number(getComputedStyle(mark).opacity) : 1;
      if (mark instanceof SVGPathElement) ctx.stroke(new Path2D(mark.getAttribute('d') ?? ''));
      else for (const dot of mark.querySelectorAll('circle')) { ctx.beginPath(); ctx.arc(dot.cx.baseVal.value, dot.cy.baseVal.value, dot.r.baseVal.value, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    // 窗图留着孩子看到的淡记号；交给老师看的图只画新记号。
    const pp = page;
    for (const answer of pp?.teacher.answers ?? []) {
      const { x, y, width } = answerType(g.hw?.space ?? null, answer.box);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${answer.font}px sans-serif`;
      ctx.fillText(answer.text, x, y, width);
    }
    if (pp?.kind === 'photo' && pp.day) pp.photos.forEach((ph, i) => {
      const got = past?.[ph.src];
      if (!got) return;
      const top = g.sheets[i].top;
      ctx.save();
      ctx.translate(0, top);
      ctx.strokeStyle = TEACHER_INK; ctx.fillStyle = TEACHER_INK; ctx.lineWidth = 3 / k;
      for (const m of got.marks) {
        if (!asSeen && m.old) continue;
        ctx.globalAlpha = asSeen ? (m.old ? 0.3 : 0.85) : 1;
        if (m.k === '加点') { for (const d of dotSpots(m.box, m.text)) { ctx.beginPath(); ctx.arc(d.cx, d.cy, d.r, 0, Math.PI * 2); ctx.fill(); } continue; }
        ctx.stroke(new Path2D(pathD(m.k === '圈' ? ringPath(m.box, seedOf(m.text)) : underPath(m.box))));
      }
      ctx.globalAlpha = 1; ctx.strokeStyle = KID_INK; ctx.lineWidth = (KID_INK_WIDTH * 0.7) / k;
      for (const st of got.ink) { ctx.beginPath(); st.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
      ctx.restore();
    });
    ctx.restore();
    // 盖住的(遮、盖):孩子眼前就是盖着的
    drawCovers(ctx, svg);
    // 孩子在田字格里写的字(铅笔色,线宽跟着格)
    drawCells(ctx);
    ctx.strokeStyle = KID_INK; ctx.lineWidth = (KID_INK_WIDTH * 0.7) / k;
    for (const st of ink) {
      const dy = paperOffset(g.hw?.space ?? null, st[0][1]);
      ctx.beginPath(); st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + dy) : ctx.moveTo(x, y + dy))); ctx.stroke();
    }
    // 白纸条:白纸、摆的图形、写的字、孩子在上面画的
    const p = page;
    if (strip && p) {
      const [sx1, sy1, sx2, sy2] = strip.lay.rect;
      ctx.fillStyle = STRIP_FILL; ctx.fillRect(sx1, sy1, sx2 - sx1, sy2 - sy1);
      for (const slot of strip.lay.slots) {
        const { layers, marks } = stripArt(slot, p.kid.turns[`${strip.key}#${slot.n}`] ?? 0);
        ctx.save();
        if (slot.item.kind === 'shape') ctx.transform(slot.scale!, 0, 0, slot.scale!, slot.ox!, slot.oy!);
        for (const { d, fill } of layers) { ctx.fillStyle = fill; ctx.fill(new Path2D(d)); }
        if (slot.item.kind === 'write') {
          const type = stripType(slot);
          ctx.fillStyle = type.color; ctx.font = `${slot.font}px sans-serif`; ctx.textAlign = type.align; ctx.textBaseline = 'middle';
          ctx.fillText(slot.item.text, type.x, type.y, type.width);
        } else for (const sk of marks) skeletonDraw(ctx, sk);
        ctx.restore();
      }
      ctx.strokeStyle = KID_INK; ctx.lineWidth = (KID_INK_WIDTH * 0.7) / k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const st of stripInk) { ctx.beginPath(); st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    }
    return cv.toDataURL(type, 0.8);
  } catch {
    return undefined;
  } finally {
    if (cv) cv.width = cv.height = 0;
  }
}
