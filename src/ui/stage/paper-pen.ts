/**
 * 课本大答卷共用的笔和橡皮。按整笔保存，笔尖接管时撤掉掌缘未抬起的触摸。
 * 横竖屏沿用纸上坐标，保留原有算式的比例，也允许在新露出的纸边继续写。
 */
import { useEffect, useRef, useState } from 'react';
import { LESSON_CELL_STROKES, LESSON_INK_POINTS, type BookInk } from '../../schema/index.ts';
import { STAGE_SOURCE, type FromStage } from './protocol.ts';
import { PAPER_INK_LIMIT } from '../../schema/book-squares.ts';

type Ink = BookInk['ink'];
type Point = Ink[number][number];
type Pen = React.PointerEvent<SVGSVGElement>;

export function paperViewBox(ink: Ink): string {
  let half = 500, bottom = 360;
  for (const line of ink) for (const [x, y] of line) {
    half = Math.max(half, Math.abs(x - 500));
    bottom = Math.max(bottom, y);
  }
  return [500 - half, 0, half * 2, bottom].join(' ');
}

/** 提问截图中整张纸按可见笔迹等比缩放，原题圈画和答数按题面定位。 */
export function drawPaperInk(ctx: CanvasRenderingContext2D, svg: SVGSVGElement, x: number, y: number,
  w: number, h: number, fit: boolean, width?: number) {
  ctx.save();
  const box = svg.viewBox.baseVal;
  const k = Math.min(w / box.width, h / box.height);
  ctx.translate(x + (fit ? (w - box.width * k) / 2 : 0),
    y + (fit && svg.classList.contains('bk-page-field') ? (h - box.height * k) / 2 : 0));
  ctx.scale(fit ? k : w / box.width, fit ? k : h / box.height);
  ctx.translate(-box.x, -box.y);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const path of svg.querySelectorAll(':scope > path')) {
    ctx.lineWidth = width ?? (Number(path.getAttribute('stroke-width')) || 12);
    ctx.strokeStyle = path.getAttribute('stroke') ?? '#4a5260';
    ctx.stroke(new Path2D(path.getAttribute('d') ?? ''));
  }
  ctx.restore();
}

// 在屏幕坐标里判断橡皮与整条线段的距离，笔划很快、采样点相隔很远时也能擦到。
function erase(ink: Ink, x: number, y: number, sx: number, sy: number) {
  return ink.filter(line => !line.some(([u, v], i) => {
    const [a, b] = line[i - 1] ?? line[i];
    const dx = (u - a) * sx, dy = (v - b) * sy;
    const px = x - a * sx, py = y - b * sy;
    const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - t * dx, py - t * dy) < 8;
  }));
}

interface Options {
  written?: BookInk['cells']; pending: boolean; erasing: boolean; readOnly?: boolean;
  replace?(id: string): boolean;
  onActive(id: string): void; onFull(): void; onSave(id: string, strokes: Ink): void;
}

export function usePaperPen({ written, pending, erasing, readOnly, replace, onActive, onFull, onSave }: Options) {
  const [ink, setInk] = useState<BookInk['cells']>({});
  const pen = useRef<{ pointer: number; type: string; id: string; original: Ink; base: Ink; strokes: Ink; points: Point[]; x: number; y: number }>();
  // 按钮在舞台内，老师签在外层页面。只在进入/离开遮挡区时通知外层，不转发笔尖位置。
  const crossing = useRef<Element | null>(null);
  const trace = (root: Element | null) => {
    if (root === crossing.current) return;
    crossing.current?.classList.remove('bk-crossing');
    crossing.current = root;
    root?.classList.add('bk-crossing');
    window.parent.postMessage({ source: STAGE_SOURCE, type: 'paperTrace', active: !!root } satisfies FromStage, location.origin);
  };
  useEffect(() => () => trace(null), []);
  const down = (e: Pen, id: string) => {
    if (pending || readOnly || e.button !== 0 || (pen.current && (e.pointerType !== 'pen' || pen.current.type === 'pen'))) return;
    const touch = pen.current;
    if (touch) {
      trace(null);
      pen.current = undefined;
      setInk(old => ({ ...old, [touch.id]: touch.original }));
    }
    const original = touch?.id === id ? touch.original : ink[id] ?? written?.[id] ?? [];
    const eraseHere = erasing && !e.currentTarget.classList.contains('bk-blank-zoom');
    const base = !eraseHere && replace?.(id) ? [] : original;
    if (!eraseHere && base.length >= LESSON_CELL_STROKES) { onFull(); return; }
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成触摸没有捕获。 */ }
    pen.current = { pointer: e.pointerId, type: e.pointerType, id, original, base, strokes: original, points: [], x: e.clientX, y: e.clientY };
    onActive(id);
    move(e);
  };
  const move = (e: Pen) => {
    const p = pen.current;
    if (!p || e.pointerId !== p.pointer) return;
    const svg = e.currentTarget;
    if (svg.hasAttribute('data-paper-ink')) {
      const root = svg.closest('.bk-answer-paper');
      const tools = root?.querySelector('.bk-paper-actions')?.getBoundingClientRect();
      trace(tools && e.clientX >= tools.left - 14 && e.clientX <= tools.right + 14
        && e.clientY >= innerHeight / 2 - 65 && e.clientY <= tools.bottom + 10 ? root : null);
    }
    const m = svg.getScreenCTM();
    if (!m || !m.a || !m.d) return;
    const sx = Math.hypot(m.a, m.b), sy = Math.hypot(m.c, m.d);
    const box = svg.getBoundingClientRect();
    const x = Math.min(box.right, Math.max(box.left, e.clientX)), y = Math.min(box.bottom, Math.max(box.top, e.clientY));
    const local = new DOMPoint(x, y).matrixTransform(m.inverse());
    const frame = svg.classList.contains('bk-blank-zoom') ? svg.viewBox.baseVal : undefined;
    if (erasing && !frame) {
      const kept = erase(p.strokes, local.x * sx, local.y * sy, sx, sy);
      if (kept.length === p.strokes.length) return;
      p.strokes = kept;
    } else {
      // 等比缩放的手写格两侧可能有边距。笔尖滑出后仍捕获，落点须留在原格里。
      const point: Point = frame ? [
        Math.max(frame.x, Math.min(frame.x + frame.width, Math.round(local.x))),
        Math.max(frame.y, Math.min(frame.y + frame.height, Math.round(local.y))),
      ] : [Math.max(-PAPER_INK_LIMIT, Math.min(PAPER_INK_LIMIT, Math.round(local.x))), Math.max(0, Math.min(PAPER_INK_LIMIT, Math.round(local.y)))];
      const last = p.points.at(-1);
      if (!last) { p.points.push(point); return; }
      if (p.points.length === 1 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 2) return;
      if (Math.hypot((point[0] - last[0]) * sx, (point[1] - last[1]) * sy) < .75) return;
      if (p.points.length >= LESSON_INK_POINTS) p.points = p.points.filter((_, i) => i % 2 === 0);
      p.points.push(point);
      p.strokes = [...p.base, p.points];
    }
    const next = p.strokes;
    setInk(old => ({ ...old, [p.id]: next }));
  };
  const end = (e: Pen) => {
    const p = pen.current;
    if (!p || e.pointerId !== p.pointer) return;
    if (e.type === 'pointerup') move(e);
    trace(null);
    pen.current = undefined;
    if (p.original === p.strokes) return;
    if (e.type !== 'pointerup') {
      setInk(old => ({ ...old, [p.id]: p.original }));
      return;
    }
    onSave(p.id, p.strokes);
  };
  const clear = (id: string) => {
    if (pen.current || pending || readOnly) return;
    setInk(old => ({ ...old, [id]: [] }));
    onSave(id, []);
  };
  return { ink, down, move, end, pen, clear };
}
