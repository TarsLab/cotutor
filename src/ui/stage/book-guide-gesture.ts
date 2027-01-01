/**
 * 连续讲解纸上的教学手势。滑动从教具指定的区域起手，未指定时沿整条箭头留出一指宽的余量。
 * 浏览器在按下时决定能否翻页，所以预先摆好 touch-action:none 的区域，不能等滑出方向再拦。
 * 捕获后只看这一指沿箭头走了多远，横向教具可以把这个进度画成弧线。
 */
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { Action } from '../../schema/book-lesson-story.ts';

type Position = { x: number; y: number };
type Pointer = PointerEvent<HTMLButtonElement>;
export type GuideArea = { left: number; top: number; right: number; bottom: number };

const routeRadius = (scale: number) => Math.min(42, Math.max(24, scale * 48));
const tapRadius = (scale: number) => Math.max(44, scale * 60);

/** 向上读条形时，手掌会盖住零线下的类名。指尖正下方一只手的高度内有字，就保留整根箭头和起点。 */
export function cueAboveLabel({ x, y }: Position, size: number, text: GuideArea[]) {
  if (text.some(t => t.left <= x && t.right >= x && t.top >= y && t.top < y + 52 * size && t.bottom > t.top))
    return { start: 0, end: 1, ring: false };
}

/** 用屏幕像素比较字框。横箭头挪到字下，连词与落数只画原路线中间的一段。 */
export function cueOnText(from: Position, to: Position | undefined, scale: number, text: GuideArea[]) {
  const { x, y } = from;
  const single = (box: GuideArea) => box.right - box.left <= (box.bottom - box.top) * 1.15;
  if (to && y !== to.y) {
    const length = Math.hypot(to.x - x, to.y - y);
    // 短箭头要保留滑动距离。其余沿原线找出字边，起点和终点合计最多让出六成。
    if (length < 42) return;
    const boxAt = (p: Position) => text.find(b => b.left <= p.x && p.x <= b.right && b.top <= p.y && p.y <= b.bottom);
    const a = boxAt(from), b = boxAt(to);
    if (!a && !b) return;
    const trim = (box: GuideArea | undefined, p: Position, q: Position) => {
      if (!box) return 0;
      const w = q.x > p.x ? box.right - p.x : p.x - box.left;
      const h = q.y > p.y ? box.bottom - p.y : p.y - box.top;
      return Math.min(.3, (w + 7) / Math.abs(q.x - p.x), (h + 7) / Math.abs(q.y - p.y));
    };
    const ring = !!a && single(a) && length > 80 * scale;
    return { start: ring ? 24 * scale / length : trim(a, from, to), end: 1 - trim(b, to, from), ring };
  }
  const end = to?.x ?? x;
  const labels = text.filter(b => b.left <= Math.max(x, end) && b.right >= Math.min(x, end) &&
    b.top <= y && b.bottom >= y && b.bottom > b.top);
  if (!labels.length) return;
  // 竖式相邻的两行都可能有数字。圈住单字，不向下挪到另一行。
  const first = labels[0];
  if (!to && single(first)) return 'ring';
  const edge = Math.max(...labels.map(b => b.bottom)) - y;
  const room = (to ? routeRadius(scale) : tapRadius(scale)) - 5;
  return Math.min(room, edge + (to ? 6 : 10)) / scale;
}

// 用一条两端圆头的窄带接住斜向连线，避免把包住斜线的整个矩形都变成不能翻页的区域。
function guideRoute(a: Position, b: Position, scale: number) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const radius = routeRadius(scale);
  return {
    width: Math.hypot(dx, dy) + 2 * radius, height: 2 * radius,
    left: a.x, top: a.y - radius,
    transform: `rotate(${Math.atan2(dy, dx)}rad) translateX(-${radius}px)`,
  };
}

export function guideMotion(from: Position, to: Position, down: Position) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const span = Math.max(1, Math.hypot(dx, dy));
  const along = (x: number, y: number) => (x * dx + y * dy) / span;
  // 从小手走到的地方接着滑，剩余距离也能走完整段。从标记外起手时按原跨度算。
  const offset = along(down.x - from.x, down.y - from.y);
  const travel = offset > 0 && offset < span ? Math.max(.25 * span, span - offset) : span;
  // 手机短箭头中途接手时，允许滑到终点前一像素松手，仍排除轻点时的微小抖动。
  const minimum = Math.max(6, Math.min(10, travel - 1));
  const threshold = Math.max(minimum, Math.min(36, travel * .28));
  // 倒跳的后半段弧线很陡，手指向下的同时仍有向前的位移。
  return (x: number, y: number) => {
    const advance = along(x - down.x, y - down.y);
    const distance = Math.hypot(x - down.x, y - down.y);
    return {
      fraction: Math.min(1, Math.max(0, advance / travel)),
      accepted: advance >= Math.max(threshold, .3 * distance),
    };
  };
}

type Contact = { id: number; read: ReturnType<typeof guideMotion> };

// 转屏以后旧指针的位置已不可用，切走页面也不能把中途停下当作松手提交。
export function watchGesture(cancel: () => void) {
  window.addEventListener('resize', cancel);
  window.addEventListener('blur', cancel);
  document.addEventListener('visibilitychange', cancel);
  return () => {
    window.removeEventListener('resize', cancel);
    window.removeEventListener('blur', cancel);
    document.removeEventListener('visibilitychange', cancel);
  };
}

// 点按默认立即落定。只有明确提供时长的教具才在松手后走完这一拍，不能用题稿拖长等待。
export function tapDuration(value: unknown) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 1000 ? value : 0;
}

export function landingDuration(tap: boolean, tapMotionMs: unknown, reduced: boolean) {
  if (reduced) return 0;
  return tap ? tapDuration(tapMotionMs) : 180;
}

export function useGuideGesture(action: Action | undefined, area: GuideArea | undefined,
  count: (fraction: number) => void, complete: () => void, tapMotionMs?: unknown) {
  const surface = useRef<HTMLSpanElement>(null);
  const contact = useRef<Contact>();
  const animation = useRef(0);
  const [preview, setPreview] = useState<number | null>(null);
  const cancel = () => {
    contact.current = undefined;
    cancelAnimationFrame(animation.current);
    animation.current = 0;
    setPreview(null);
  };
  useLayoutEffect(() => {
    if (!action) return cancel();
    const stop = watchGesture(cancel);
    return () => { stop(); cancelAnimationFrame(animation.current); };
  }, [action]);

  useLayoutEffect(() => {
    const el = surface.current;
    if (!el || !action || action.gesture === 'tap') return;
    const host = el.parentElement!, svg = host.querySelector('svg')!;
    const place = () => {
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const box = host.getBoundingClientRect();
      const project = (x: number, y: number) => new DOMPoint(x, y).matrixTransform(matrix);
      const a = area ? project(area.left, area.top) : project(...action.from);
      const b = area ? project(area.right, area.bottom) : project(...action.to);
      const shape = area ? { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y, transform: '' }
        : guideRoute(a, b, matrix.a);
      el.style.width = shape.width + 'px';
      el.style.height = shape.height + 'px';
      el.style.left = shape.left - box.x + 'px';
      el.style.top = shape.top - box.y + 'px';
      el.style.transform = shape.transform;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(svg);
    observer.observe(host);
    return () => observer.disconnect();
  }, [action, area]);

  function start(e: Pointer) {
    if (!action || e.button !== 0 || !e.isPrimary || contact.current || animation.current) return;
    if (action.gesture !== 'tap' && e.target !== surface.current) return;
    const matrix = e.currentTarget.querySelector('svg')?.getScreenCTM();
    if (!matrix) return;
    const from = new DOMPoint(...action.from).matrixTransform(matrix);
    const down = { x: e.clientX, y: e.clientY };
    const dist = (x: number, y: number) => Math.hypot(x - down.x, y - down.y);
    if (action.gesture === 'tap' && Math.hypot(down.x - from.x, down.y - from.y) > tapRadius(matrix.a)) return;
    const read = action.gesture === 'tap'
      ? (x: number, y: number) => ({ fraction: 0, accepted: dist(x, y) < 46 })
      : guideMotion(from, new DOMPoint(...action.to).matrixTransform(matrix), down);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成事件没有实际指针 */ }
    contact.current = { id: e.pointerId, read };
    setPreview(0);
  }

  function move(e: Pointer) {
    const d = contact.current;
    if (d?.id !== e.pointerId) return;
    const { fraction } = d.read(e.clientX, e.clientY);
    setPreview(fraction);
    if (fraction > 0) count(fraction);
  }

  function finish(e: Pointer) {
    const d = contact.current;
    if (!action || d?.id !== e.pointerId) return;
    contact.current = undefined;
    const { fraction, accepted } = d.read(e.clientX, e.clientY);
    if (!accepted) return cancel();
    // 快划或中途松手时补到终点，计数仍按经过顺序入队。系统取消不会走到这里。
    const tap = action.gesture === 'tap';
    const ms = landingDuration(tap, tapMotionMs, matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!ms || fraction === 1) return complete();
    const begin = performance.now();
    const land = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - begin) / ms));
      // 落多张卡时每张分到相同时间。划动松手后仍按原来的减速曲线收尾。
      const f = tap ? t : 1 - (1 - fraction) * (1 - t) ** 2;
      setPreview(f);
      count(f);
      if (t < 1) animation.current = requestAnimationFrame(land);
      else { animation.current = 0; complete(); }
    };
    animation.current = requestAnimationFrame(land);
  }

  const interrupt = (e: Pointer) => { if (contact.current?.id === e.pointerId) cancel(); };
  return {
    surface, preview,
    handlers: { onPointerDown: start, onPointerMove: move, onPointerUp: finish,
      onPointerCancel: interrupt, onLostPointerCapture: interrupt },
  };
}
