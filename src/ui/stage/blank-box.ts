/**
 * 放大手写格与题面共用原书坐标，批改也直接读原笔。
 * 在印刷框里居中取出与书写格同形的范围，避免把横线上的数字压扁。旧笔写到两端时保留整格。
 */
import { CELL_UNIT, type BookInk } from '../../schema/index.ts';
import type { BlankSize } from '../../schema/book-squares.ts';

export function blankBox([l, t, r, b]: readonly number[], size: BlankSize, ink: BookInk['ink']) {
  const scale = CELL_UNIT / Math.max(r - l, b - t);
  const width = Math.round((r - l) * scale), height = Math.round((b - t) * scale);
  const ratio = size === 'long' ? 3.2 : size === 'square' ? 1 : 1.5;
  const h = Math.floor(Math.min(width / ratio, height)), w = Math.round(h * ratio);
  const x = Math.floor((width - w) / 2), y = Math.floor((height - h) / 2);
  const legacy = ink.some(line => line.some(([a, b]) => a < x || b < y || a > x + w || b > y + h));
  const box = legacy ? [0, 0, width, height] : [x, y, w, h];
  return { viewBox: box.join(' '), unit: Math.min(box[2], box[3]), ratio };
}
