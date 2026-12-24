/**
 * 对着原题做的移动、圈画和连线。形状只由题目决定，手指的起落点和重看时
 * 的图从同一组坐标还原。过河第一问只看规则，不能替四只动物选好石头。
 */
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import { layout } from './book-lesson-layout.ts';
import { riverTotals } from './book-times-material.ts';

export type TimesMotion =
  | { display: 'shift'; together: boolean; intro: boolean }
  | { display: 'sign'; rotate: boolean }
  | { display: 'house'; card: number; target: number }
  | { display: 'jump'; runner: number; stride: number; jumps: number }
  | { display: 'river'; animal: number; route: number[] }
  | { display: 'triples'; row: number }
  | { display: 'sticks'; sides: number[] }
  | { display: 'frogs'; begin: number; end: number }
  | { display: 'forest'; trees: number };

export const triangleAt = (row: number, col: number): Point => [200 + col * 100, 53 + row * 78];
export function shift(i: number) {
  const together = i !== 1;
  const plan = layout({ kind: 'timesLesson', display: 'shift', together, intro: !i });
  if (!i) plan.add('ready', tap(...triangleAt(1, 2)));
  plan.add('move', drag(triangleAt(3, 0), triangleAt(0, 0)));
  if (!together) plan.add('move', drag(triangleAt(3, 1), triangleAt(0, 1)));
  if (i === 2) {
    plan.add('count', swipe(triangleAt(0, 2), triangleAt(2, 2)), 3);
  }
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
export function houses(i: number) {
  const target = [0, 1, 1, 2, 2, 3, 3, 3][i];
  const plan = layout({ kind: 'timesLesson', display: 'house', card: i, target });
  plan.add('move', drag([400, 65], houseAt(target)));
  plan.show();
  return plan;
}

export const landing = (n: number): Point => [75 + n * 130, 203];
export function jumps(i: number) {
  const runner = Math.floor(i / 4), stride = [2, 3, 5][runner], n = i % 4 + 2;
  const plan = layout({ kind: 'timesLesson', display: 'jump', runner, stride, jumps: n });
  plan.add('jump', swipe(landing(n - 1), landing(n)), stride);
  plan.show();
  return plan;
}

export const stoneAt = (i: number): Point => [120 + i % 4 * 186, 109 + Math.floor(i / 4) * 86];
export function river(i: number) {
  const animal = i - 1, route = [[], [0, 1, 6], [2, 5, 7], [3, 8, 10], [4, 9, 11]][i];
  const plan = layout({ kind: 'timesLesson', display: 'river', animal, route });
  if (!i) {
    plan.add('ready', swipe([120, 40], [678, 40]), riverTotals.length);
  } else {
    for (const stone of route) plan.add('ready', tap(...stoneAt(stone)));
  }
  plan.show();
  return plan;
}

export const tripleAt = (row: number, col: number): Point => [78 + col * 39, 42 + row * 51];
// 单独求助某一行时，不能假定上面的几行已经圈过。负进度表示手指还没落下。
export function tripleEnd(row: number, target: number, fraction: number) {
  return row === target && fraction >= 0 ? (3 * (row + 1) - 1) * fraction : -1;
}
export function triples(i: number) {
  const n = i + 1;
  const plan = layout({ kind: 'timesLesson', display: 'triples', row: i });
  plan.add('group', swipe(tripleAt(i, 0), tripleAt(i, tripleEnd(i, i, 1))), n);
  plan.show();
  return plan;
}

export const stickAt = (n: number, i: number): Point => [400 + (i - (n - 1) / 2) * 244, 228];
export function sticks(i: number) {
  const sides = [[1, 2, 3], [4], [4, 5, 6]][i];
  const plan = layout({ kind: 'timesLesson', display: 'sticks', sides });
  if (i === 1) {
    plan.add('count', swipe([283, 228], [517, 228]), sides[0]);
  } else {
    plan.add('count', swipe(stickAt(3, 0), stickAt(3, 2)), sides.length);
  }
  plan.show();
  return plan;
}

export function frogs(i: number) {
  const begin = i + 1, end = i === 3 ? 6 : begin;
  const plan = layout({ kind: 'timesLesson', display: 'frogs', begin, end });
  for (let n = begin; n <= end; n++) {
    plan.add('count', swipe([160, 256], [640, 256]), 3);
  }
  plan.show(end - begin + 1);
  return plan;
}

export const woodAt: Point[] = [[258, 78], [164, 237], [352, 237], [545, 168], [699, 168]];
export function forest(i: number) {
  const trees = i ? 5 : 3;
  const plan = layout({ kind: 'timesLesson', display: 'forest', trees });
  for (let n = 0; n < trees; n++) plan.add('ready', tap(...woodAt[n]));
  plan.show();
  return plan;
}
