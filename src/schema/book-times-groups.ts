/**
 * 乘法课把一份实物、一个加数和一次读数放在一起。点一份或划过几份时只数完整的组，
 * 横着看和竖着看沿用同一个点阵，转向时只换圈法。金额等大数也可以直接用一张数卡。
 */
import { num, swipe, tap, type Point } from './book-lesson-story.ts';
import { layout } from './book-lesson-layout.ts';
import type { TimesMaterial } from './book-times-source.ts';
import type { ShareItem } from './book-sharing-lesson.ts';

export type TimesItem = ShareItem | '乘客' | '樱桃' | '小熊' | '汤圆' | '香蕉' | '盒子' | '灯' | '苹果' | '铅笔' | '书本'
  | '红点' | '紫点' | '糖葫芦' | '地砖' | '桌子' | '玩具车' | '电池' | '西瓜' | '蛋糕' | '蚂蚁' | '数卡' | '空心圆';
type Direction = 'rows' | 'columns' | 'piles';
export type TimesGroups = {
  display: 'groups'; item: TimesItem; sizes: number[]; direction: Direction;
  labels: string[]; start: number; end: number; removed: number; capacity: number;
  turn?: boolean; heading?: string[]; extra?: number; unit?: string;
};
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const repeat = (size: number, n: number) => range(n).map(() => size);

type Options = Partial<Omit<TimesGroups, 'display' | 'item' | 'sizes'>> & { demo?: number };

// 同一数组按行或按列选择，物品在两次操作之间不能移位。
export function gridOf(g: TimesGroups) {
  if (!g.turn && g.item !== '红点' && g.item !== '紫点') return;
  const rows = g.direction === 'rows' ? g.sizes.length : g.capacity;
  const cols = g.direction === 'rows' ? g.capacity : g.sizes.length;
  const dx = Math.min(100, 574 / cols), dy = Math.min(72, 238 / rows);
  const x = (j: number) => 355 + (j - (cols - 1) / 2) * dx;
  const y = (i: number) => 145 + (i - (rows - 1) / 2) * dy;
  return { rows, cols, dx, dy, x, y };
}

export function groupAt(g: TimesGroups, i: number): Point {
  const n = g.sizes.length;
  const grid = gridOf(g);
  if (grid) return g.direction === 'rows' ? [355, grid.y(i)] : [grid.x(i), 145];
  if (g.direction === 'rows') return [400, 170 + (i - (n - 1) / 2) * Math.min(100, 300 / n)];
  return [400 + (i - (n - 1) / 2) * Math.min(286, 736 / n), g.heading ? 170 : 144];
}

export function groups(item: TimesItem, sizes: number[], { demo = 1, ...options }: Options = {}) {
  // 图上保留已数过各组的短标签。计数配音只覆盖这次手势经过的组。
  let total = 0;
  const labels = sizes.map((n, i) => {
    total += n;
    if (i === sizes.length - 1) total -= options.removed ?? 0;
    return num(total);
  });
  const picture: TimesGroups = { display: 'groups', item, sizes, labels, direction: 'piles', start: 0, end: sizes.length,
    removed: 0, capacity: Math.max(...sizes), ...options };
  const plan = layout({ kind: 'timesLesson', ...picture });
  const { start, end } = picture;
  const from = groupAt(picture, start);
  plan.add('group', end - start === 1 ? tap(...from) : swipe(from, groupAt(picture, end - 1)), end - start);
  if (picture.turn) {
    const turned = turnGroups(picture);
    plan.add('group', swipe(groupAt(turned, 0), groupAt(turned, turned.end - 1)), turned.end);
  }
  plan.show(demo);
  return plan;
}

export function turnGroups(g: TimesGroups): TimesGroups {
  const n = g.capacity, size = g.sizes.length;
  return { ...g, sizes: repeat(size, n), capacity: size, end: n, labels: range(n).map(i => num((i + 1) * size)),
    direction: g.direction === 'rows' ? 'columns' : 'rows' };
}

export function dots(a: number, b: number, options?: Options) {
  return groups('圆片', repeat(a, b), { direction: 'columns', ...options });
}

export function fact(size: number, n: number, item: TimesItem = '圆片') {
  // 一行口诀，交换两个乘数后相同的算式只写一次。
  return groups(item, repeat(size, n), { direction: 'columns', demo: size === n ? 2 : 3 });
}

export function multiples(task: 'twos' | 'threes' | 'fours' | 'fives' | 'sixes', m: TimesMaterial['twos'], i: number) {
  const six = task === 'sixes', five = task === 'fives';
  const { factor, factors, counts } = m;
  if (i >= counts.length) return fact(factor, factors[i - counts.length], six ? '糖葫芦' : '圆片');
  const item = six ? '糖葫芦' : five ? '小熊' : '汤圆';
  const direction = five ? 'piles' : six ? 'columns' : 'rows';
  const n = counts[i];
  return groups(item, repeat(factor, n), { start: Math.max(n - 2, 0), direction });
}
