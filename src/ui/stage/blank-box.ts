/**
 * 放大手写格与题面共用原书坐标，批改也直接读原笔。
 * 在印刷框里居中取出与书写格同形的范围，避免把横线上的数字压扁。旧笔写到两端时保留整格。
 */
import { CELL_UNIT, type BookInk } from '../../schema/index.ts';
import type { BlankSize } from '../../schema/book-squares.ts';

export type BlankFrame = readonly [x: number, y: number, width: number, height: number];

export function blankBox([l, t, r, b]: readonly number[], size: BlankSize, ink: BookInk['ink'], aspect?: number) {
  const scale = CELL_UNIT / Math.max(r - l, b - t);
  const width = Math.round((r - l) * scale), height = Math.round((b - t) * scale);
  const ratio = size === 'long' ? 3.2 : size === 'square' ? 1 : 1.5;
  const shape = aspect ?? ratio;
  const h = Math.max(1, Math.floor(Math.min(width / shape, height))), w = Math.round(h * shape);
  const x = Math.floor((width - w) / 2), y = Math.floor((height - h) / 2);
  const legacy = ink.some(line => line.some(([a, b]) => a < x || b < y || a > x + w || b > y + h));
  const frame: BlankFrame = legacy ? [0, 0, width, height] : [x, y, w, h];
  return { frame, viewBox: frame.join(' '), unit: Math.min(frame[2], frame[3]), ratio };
}

/** 横屏大白板的数字可能只占原书格的一角。题面和交卷图等比居中看原笔，不改落盘坐标。 */
export function blankPreview(box: readonly number[], size: BlankSize, ink: BookInk['ink']) {
  const { frame, viewBox, unit } = blankBox(box, size, ink);
  if (!ink.length) return { frame, viewBox, unit };
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const line of ink) for (const [x, y] of line) {
    l = Math.min(l, x); t = Math.min(t, y);
    r = Math.max(r, x); b = Math.max(b, y);
  }
  if (!Number.isFinite(l)) return { frame, viewBox, unit };
  const height = Math.max(unit * .36, (b - t) * 1.23, (r - l) * .22);
  const width = Math.max(height * .6, r - l + height * .22);
  const preview: BlankFrame = [(l + r - width) / 2, (t + b - height) / 2, width, height];
  return { frame: preview, viewBox: preview.join(' '), unit: height };
}

// 书上的四格比白板更扁。让整式和印好的例题字高接近，写在白板一侧也居中回显。
export function equationPaths(box: readonly number[], ink: BookInk['ink']): BookInk['ink'] {
  const [l, t, r, b] = box;
  const [x, y, w, h] = blankPreview(box, 'long', ink).frame;
  const scale = Math.min((r - l) / w, (b - t) * .84 / h);
  return ink.map(line => line.map(([u, v]) => [
    (l + r) / 2 + (u - x - w / 2) * scale,
    (t + b) / 2 + (v - y - h / 2) * scale,
  ]));
}

// 按 SVG 默认的 xMidYMid meet 反推笔尖位置。刚打开时只要白框已有尺寸就能写，
// 不依赖 SVG 的屏幕变换矩阵。旧笔用整格时可能留白，不能把新笔拉长或写到格外。
export function blankPoint([x, y, w, h]: BlankFrame, rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  clientX: number, clientY: number, erasing = false) {
  const scale = Math.min(rect.width / w, rect.height / h);
  if (!(scale > 0)) return;
  // 写字时把笔迹收在格内。橡皮则跟着真实笔尖，经过框外不能贴着边缘继续擦。
  const axis = (d: number, start: number, span: number) => {
    const pos = span / 2 + d / scale;
    return start + (erasing ? pos : Math.max(0, Math.min(span, Math.round(pos))));
  };
  return {
    x: axis(clientX - rect.left - rect.width / 2, x, w),
    y: axis(clientY - rect.top - rect.height / 2, y, h),
    sx: scale, sy: scale,
  };
}
