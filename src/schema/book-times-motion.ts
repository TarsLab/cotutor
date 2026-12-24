/**
 * 对着原题做的移动、圈画和连线。形状只由题目决定，手指的起落点和重看时
 * 的图从同一组坐标还原。过河第一问只看规则，不能替四只动物选好石头。
 */
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import { layout } from './book-lesson-layout.ts';
import type { TimesMaterial } from './book-times-source.ts';
import { houseTarget, riverRoutes, wordParts } from './book-times-material.ts';

export type TimesMotion =
  | { display: 'shift'; together: boolean; intro: boolean; grid: TimesMaterial['triangles'] }
  | { display: 'sign'; rotate: boolean }
  | { display: 'house'; card: string; target: number; labels: string[] }
  | { display: 'jump'; runner: number; name: string; stride: number; jumps: number }
  | { display: 'river'; river: TimesMaterial['river']; animal: number; route: number[] }
  | { display: 'triples'; row: number; each: number; dots: number }
  | { display: 'sticks'; sides: number[] }
  | { display: 'frogs'; begin: number; end: number; parts: TimesMaterial['frogs']['parts'] }
  | { display: 'forest'; base: string; positions: Point[] };

export const triangleAt = ({ rows, cols }: TimesMaterial['triangles'], row: number, col: number): Point =>
  [400 + (col - (cols - 1) / 2) * 100, 53 + row * 234 / rows];
export function shift(grid: TimesMaterial['triangles'], i: number) {
  const { rows, move } = grid;
  const together = i !== 1;
  const plan = layout({ kind: 'timesLesson', display: 'shift', together, intro: !i, grid });
  if (!i) plan.add('ready', tap(...triangleAt(grid, 1, move)));
  for (let j = 0; j < (together ? 1 : move); j++)
    plan.add('move', drag(triangleAt(grid, rows, j), triangleAt(grid, 0, j)));
  if (i === 2) plan.add('count', swipe(triangleAt(grid, 0, move), triangleAt(grid, rows - 1, move)), rows);
  plan.show();
  return plan;
}

export function timesSign(rotate: boolean) {
  const plan = layout({ kind: 'timesLesson', display: 'sign', rotate });
  if (rotate) {
    plan.add('move', drag([520, 170], [485, 255]));
  } else {
    plan.add('swipe', swipe([305, 75], [495, 265]));
    plan.add('swipe', swipe([495, 75], [305, 265]));
  }
  plan.show(rotate ? 2 : 1);
  return plan;
}

export const houseAt = (i: number): Point => [124 + 184 * i, 235];
export function houses(m: TimesMaterial['houses'], i: number) {
  const target = houseTarget(m, i);
  const plan = layout({ kind: 'timesLesson', display: 'house', card: m.cards[i], labels: m.labels, target });
  plan.add('move', drag([400, 65], houseAt(target)));
  plan.show();
  return plan;
}

export const landing = (n: number): Point => [75 + n * 130, 203];
export function jumps(m: TimesMaterial['jumps'], i: number) {
  const runner = Math.floor(i / 4), [name, stride] = m.runners[runner], n = i % 4 + 2;
  const plan = layout({ kind: 'timesLesson', display: 'jump', runner, name, stride, jumps: n });
  plan.add('jump', swipe(landing(n - 1), landing(n)), stride);
  plan.show();
  return plan;
}

export const stoneAt = (i: number): Point => [120 + i % 4 * 186, 109 + Math.floor(i / 4) * 86];
export function river(m: TimesMaterial['river'], i: number) {
  const animal = i - 1, route = i ? riverRoutes(m)[animal] : [];
  const plan = layout({ kind: 'timesLesson', display: 'river', animal, route, river: m });
  if (!i) {
    plan.add('ready', swipe([120, 40], [678, 40]), m.totals.length);
  } else {
    for (const stone of route) plan.add('ready', tap(...stoneAt(stone)));
  }
  plan.show();
  return plan;
}

export const tripleAt = (dots: number, row: number, col: number): Point => [78 + col * 624 / (dots - 1), 42 + row * 51];
// 单独求助某一行时，不能假定上面的几行已经圈过。负进度表示手指还没落下。
export function tripleEnd(each: number, row: number, target: number, fraction: number) {
  return row === target && fraction >= 0 ? (each * (row + 1) - 1) * fraction : -1;
}
export function triples({ each, dots }: TimesMaterial['triples'], i: number) {
  const n = i + 1;
  const plan = layout({ kind: 'timesLesson', display: 'triples', row: i, each, dots });
  plan.add('group', swipe(tripleAt(dots, i, 0), tripleAt(dots, i, tripleEnd(each, i, i, 1))), n);
  plan.show();
  return plan;
}

export const stickAt = (n: number, i: number): Point => [400 + (i - (n - 1) / 2) * 244, 228];
export function sticks({ first, last }: TimesMaterial['sticks'], i: number) {
  const sides = [[first - 3, first - 2, first - 1], [first], [first, first + 1, last]][i];
  const plan = layout({ kind: 'timesLesson', display: 'sticks', sides });
  if (i === 1) {
    plan.add('count', swipe([283, 228], [517, 228]), sides[0]);
  } else {
    plan.add('count', swipe(stickAt(3, 0), stickAt(3, 2)), sides.length);
  }
  plan.show();
  return plan;
}

export function frogs(m: TimesMaterial['frogs'], i: number) {
  const begin = [1, ...m.counts, m.counts[1] + 1][i], end = i === 3 ? m.end : begin;
  const plan = layout({ kind: 'timesLesson', display: 'frogs', begin, end, parts: m.parts });
  for (let n = begin; n <= end; n++) {
    plan.add('count', swipe([160, 256], [640, 256]), m.parts.length);
  }
  plan.show(end - begin + 1);
  return plan;
}

export function forest(m: TimesMaterial['forest'], i: number) {
  const positions = wordParts(m, i);
  const plan = layout({ kind: 'timesLesson', display: 'forest', base: m.base, positions });
  for (const point of positions) plan.add('ready', tap(...point));
  plan.show();
  return plan;
}
