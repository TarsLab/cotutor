/** 原书画线存起止刻度，重开课页时校验笔迹是否仍在尺面以内。 */
import type { BookInk } from './index.ts';

type Ink = BookInk['ink'];
const tick = (n: number) => Number.isInteger(n) && n >= 0 && n <= 12;
export function decodeSpan(ink?: Ink): [number, number] | undefined {
  if (ink?.length !== 1 || ink[0].length !== 2) return;
  const [[a, y], [b, z]] = ink[0];
  if (y === 0 && z === 0 && tick(a) && tick(b) && a !== b) return [a, b];
}
