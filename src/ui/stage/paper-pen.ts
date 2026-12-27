/**
 * 课本大答卷共用的笔和橡皮。按整笔保存，笔尖接管时撤掉掌缘未抬起的触摸。
 * 横竖屏沿用纸上坐标，保留原有算式的比例，也允许在新露出的纸边继续写。
 */
import { useEffect, useRef, useState } from 'react';
import { LESSON_CELL_STROKES, LESSON_INK_POINTS, type BookInk } from '../../schema/index.ts';
import { STAGE_SOURCE, type FromStage } from './protocol.ts';
import { PAPER_INK_LIMIT } from '../../schema/book-squares.ts';
import { capturePencil, usePencil, usePencilCancel } from './pencil.tsx';
import { eraseStrokes, type PencilPoint } from './pencil-stroke.ts';
import { blankPoint, questionInk, type BlankFrame } from './blank-box.ts';

/** 数学答卷上孩子的铅笔色，和笔画粗细占格子短边的几分之几 */
export const WRITE_INK = '#4a5260', WRITE_WIDTH = .045;

type Ink = BookInk['ink'];
type Point = Ink[number][number];
type Surface = SVGSVGElement | HTMLDivElement;
type Pen = React.PointerEvent<Surface>;

function paperPoint(surface: Surface, frame: BlankFrame | undefined, x: number, y: number, erasing: boolean) {
  const rect = surface.getBoundingClientRect();
  if (frame) return blankPoint(frame, rect, x, y, erasing);
  if (!(surface instanceof SVGSVGElement)) return;
  const m = surface.getScreenCTM();
  if (!m || !m.a || !m.d) return;
  const local = new DOMPoint(erasing ? x : Math.min(rect.right, Math.max(rect.left, x)),
    erasing ? y : Math.min(rect.bottom, Math.max(rect.top, y))).matrixTransform(m.inverse());
  return { x: local.x, y: local.y, sx: Math.hypot(m.a, m.b), sy: Math.hypot(m.c, m.d) };
}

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
    ctx.strokeStyle = path.getAttribute('stroke') ?? WRITE_INK;
    ctx.stroke(new Path2D(path.getAttribute('d') ?? ''));
  }
  ctx.restore();
}

interface Options {
  written?: BookInk['cells']; pending: boolean; targets: string[]; readOnly?: boolean;
  editOnDown?(id: string): void;
  replace?(id: string): boolean;
  onActive(id: string): void; onFull(): void; onSave(id: string, strokes: Ink): void;
}

export function usePaperPen({ written, pending, targets, readOnly, editOnDown, replace, onActive, onFull, onSave }: Options) {
  const [saved, setSaved] = useState<BookInk['cells']>({});
  const [preview, setPreview] = useState<{ id: string; strokes: Ink }>();
  const ink = preview ? { ...saved, [preview.id]: preview.strokes } : saved;
  const pen = useRef<{ pointer: number; type: string; surface: Surface; frame?: BlankFrame; erase: boolean; previous?: PencilPoint;
    id: string; original: Ink; base: Ink; strokes: Ink; points: Point[]; x: number; y: number }>();
  // 第一笔和最后一次擦除都在抬笔时改变按钮，预览不参与判定。
  const stored = (id: string) => saved[id] ?? written?.[id] ?? [];
  const available = !readOnly && targets.some(id => stored(id).length);
  const pencil = usePencil(available ? 'paper' : undefined, () => !!pen.current);
  // 按钮在舞台内，老师签在外层页面。只在进入/离开遮挡区时通知外层，不转发笔尖位置。
  const crossing = useRef<Element | null>(null);
  const trace = (root: Element | null) => {
    if (root === crossing.current) return;
    crossing.current?.classList.remove('bk-crossing');
    crossing.current = root;
    root?.classList.add('bk-crossing');
    window.parent.postMessage({ source: STAGE_SOURCE, type: 'paperTrace', active: !!root } satisfies FromStage, location.origin);
  };
  const cancel = () => {
    if (!pen.current) return;
    trace(null);
    pencil.lift();
    pen.current = undefined;
    setPreview(undefined);
  };
  usePencilCancel(pen, cancel);
  useEffect(() => () => trace(null), []);
  const down = (e: Pen, id: string, frame?: BlankFrame, question = false) => {
    if (pending || (readOnly && !editOnDown) || (e.button !== 0 && !(e.pointerType === 'pen' && (e.buttons & 1)))) return;
    // 新的笔尖按下可以接管手掌或已经失去抬笔事件的旧笔，第二根手指不能抢笔。
    const prev = pen.current;
    if (prev && e.pointerType !== 'pen' && (prev.type === 'pen' || prev.pointer !== e.pointerId)) return;
    if (prev) cancel();
    if (readOnly) editOnDown?.(id);
    const original = question ? questionInk(stored(id)) : stored(id);
    const eraseHere = pencil.erasing;
    const base = !eraseHere && replace?.(id) ? [] : original;
    if (!eraseHere && base.length >= LESSON_CELL_STROKES) { onFull(); return; }
    capturePencil(e);
    pen.current = { pointer: e.pointerId, type: e.pointerType, surface: e.currentTarget, frame, erase: eraseHere,
      id, original, base, strokes: original, points: [], x: e.clientX, y: e.clientY };
    onActive(id);
    move(e);
  };
  const move = (e: Pen) => {
    const p = pen.current;
    if (!p || e.pointerId !== p.pointer || e.currentTarget !== p.surface) return;
    if (p.surface.hasAttribute('data-paper-ink')) {
      const root = p.surface.closest('.bk-answer-paper');
      const tools = root?.querySelector('.bk-paper-actions')?.getBoundingClientRect();
      trace(tools && e.clientX >= tools.left - 14 && e.clientX <= tools.right + 14
        && e.clientY >= innerHeight / 2 - 65 && e.clientY <= tools.bottom + 10 ? root : null);
    }
    const local = paperPoint(p.surface, p.frame, e.clientX, e.clientY, p.erase);
    if (!local) return;
    const { sx, sy } = local;
    if (p.erase) {
      pencil.point(e);
      // 笔尖被捕获后还能划出白板。长纸两边有看不见的字，不能顺着框外的轨迹擦过去。
      if (p.frame && (local.x < p.frame[0] || local.x > p.frame[0] + p.frame[2])) {
        p.previous = undefined;
        return;
      }
      const kept = eraseStrokes(p.strokes, local, p.previous);
      p.previous = local;
      if (kept === p.strokes) return;
      p.strokes = kept;
    } else {
      const point: Point = p.frame ? [local.x, local.y]
        : [Math.max(-PAPER_INK_LIMIT, Math.min(PAPER_INK_LIMIT, Math.round(local.x))), Math.max(0, Math.min(PAPER_INK_LIMIT, Math.round(local.y)))];
      const last = p.points.at(-1);
      if (!last) { p.points.push(point); return; }
      if (p.points.length === 1 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 2) return;
      if (Math.hypot((point[0] - last[0]) * sx, (point[1] - last[1]) * sy) < .75) return;
      if (p.points.length >= LESSON_INK_POINTS) p.points = p.points.filter((_, i) => i % 2 === 0);
      p.points.push(point);
      p.strokes = [...p.base, p.points];
    }
    setPreview({ id: p.id, strokes: p.strokes });
  };
  // 手写和听写可以先后填同一个空。清空、换输入方式和抬笔都更新同一份本地作答。
  const save = (id: string, strokes: Ink) => {
    setSaved(old => ({ ...old, [id]: strokes }));
    onSave(id, strokes);
  };
  const end = (e: Pen) => {
    const p = pen.current;
    if (!p || e.pointerId !== p.pointer || e.currentTarget !== p.surface) return;
    if (e.type !== 'pointerup') { cancel(); return; }
    move(e);
    cancel();
    if (p.original === p.strokes) return;
    save(p.id, p.strokes);
  };
  const clear = (id: string) => {
    if (pen.current || pending || readOnly) return;
    save(id, []);
  };
  return { ink, down, move, end, cancel, pen, clear, pencil, stored, save };
}
