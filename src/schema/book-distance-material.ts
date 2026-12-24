/**
 * 长度题的纸面条件和备选项。跟学、答卷共用图上单位，尺子随图缩放。
 * 画线存起止的刻度值而非像素，横竖屏切换后仍能从原来的两点接着量。
 */
import type { BookInk } from './index.ts';
import type { DistanceMaterial } from './book-distance-source.ts';

export const cm = (n: number, unit: string) => unit === '米' ? 100 * n : n;
export const spanLength = ({ span: [a, b] }: DistanceMaterial['pencil']['item']) => b - a;
export const unitSymbol = (text: string) => text.match(/[a-z]+/i)?.[0];
export const benchReference = (vertical: boolean) => vertical ? 243 : 308;
export const checkedLength = ({ start, end, stated, approx }: DistanceMaterial['readings']['rows'][number]) =>
  (approx ? Math.round(end - start) : end - start) === stated;
export const sailOrder = [0, 2, 1];
export const sailEdges = [[0, 1], [0, 2], [1, 2]];
// 答卷从上、下、右三点起笔，主讲和跟学沿轮廓编号。两个方向的连线按同一对端点核对。
export const sailPairs = sailEdges.map(([a, b]) => [Math.min(sailOrder[a], sailOrder[b]), Math.max(sailOrder[a], sailOrder[b])]);
export function sparsePair({ ticks, lengths }: DistanceMaterial['golomb'], i: number) {
  const d = lengths[i], a = ticks.find(n => ticks.includes(n + d))!;
  return [a, a + d];
}

type Ink = BookInk['ink'];
const tick = (n: number) => Number.isInteger(n) && n >= 0 && n <= 12;
export function encodeSpan(a: number, b: number): Ink {
  return tick(a) && tick(b) && a !== b ? [[[a, 0], [b, 0]]] : [];
}
export function decodeSpan(ink?: Ink): [number, number] | undefined {
  if (ink?.length !== 1 || ink[0].length !== 2) return;
  const [[a, y], [b, z]] = ink[0];
  if (y === 0 && z === 0 && tick(a) && tick(b) && a !== b) return [a, b];
}
