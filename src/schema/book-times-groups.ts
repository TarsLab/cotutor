/**
 * 乘法课把一份实物、一个加数和一次读数放在一起。点一份或划过几份时只数完整的组，
 * 横着看和竖着看沿用同一个点阵，转向时只换圈法。金额等大数也可以直接用一张数卡。
 */
import { count, multiplicationFact, num, product, story, swipe, tap, type Point } from './book-lesson-story.ts';
import type { ShareItem } from './book-sharing-lesson.ts';

export type TimesItem = ShareItem | '乘客' | '樱桃' | '小熊' | '汤圆' | '香蕉' | '盒子' | '灯' | '苹果' | '铅笔' | '书本'
  | '红点' | '紫点' | '糖葫芦' | '地砖' | '桌子' | '玩具车' | '电池' | '西瓜' | '蛋糕' | '蚂蚁' | '数卡' | '空心圆';
type Direction = 'rows' | 'columns' | 'piles';
export type TimesGroups = {
  display: 'groups'; item: TimesItem; sizes: number[]; direction: Direction;
  labels: string[]; start: number; end: number; removed: number; capacity: number;
  turn?: boolean; heading?: string[]; extra?: number; unit?: string;
};
export type Writing = string | string[];
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const repeat = (size: number, n: number) => range(n).map(() => size);
export const addition = (size: number, n: number) => repeat(size, n).join(' + ') + ' = ' + size * n;
export const bothWays = (a: number, b: number) => a === b ? [product(a, b)] : [product(a, b), product(b, a)];
export const saying = (n: number, size: number) => count(n) + '个' + num(size);

type Options = Partial<Omit<TimesGroups, 'display' | 'item' | 'sizes'>>;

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

export function groups(item: TimesItem, sizes: number[], title: string, ask: string, reason: string, demo: Writing, options: Options = {}) {
  let total = 0;
  const labels = sizes.map((n, i) => {
    total += n;
    if (i === sizes.length - 1) total -= options.removed ?? 0;
    return num(total);
  });
  const picture: TimesGroups = { display: 'groups', item, sizes, labels, direction: 'piles', start: 0, end: sizes.length,
    removed: 0, capacity: Math.max(...sizes), ...options };
  const { frames, add, show } = story(title, { kind: 'timesLesson', ...picture });
  const { start, end } = picture;
  const from = groupAt(picture, start);
  add('group', ask, ask, end - start === 1 ? tap(...from) : swipe(from, groupAt(picture, end - 1)));
  frames[0].counts = picture.labels.slice(start, end);
  if (picture.turn) {
    const turned = turnGroups(picture);
    const next = turned.direction === 'rows' ? '横着按行数。' : '竖着按列数。';
    add('group', next, '还是这些，换个方向，' + next, swipe(groupAt(turned, 0), groupAt(turned, turned.end - 1)));
    frames[1].counts = turned.labels;
  }
  show(reason, reason, ...[demo].flat());
  return frames;
}

export function turnGroups(g: TimesGroups): TimesGroups {
  const n = g.capacity, size = g.sizes.length;
  return { ...g, sizes: repeat(size, n), capacity: size, end: n, labels: range(n).map(i => num((i + 1) * size)),
    direction: g.direction === 'rows' ? 'columns' : 'rows' };
}

export function dots(a: number, b: number, title: string, hint: string, why: string, writing: Writing, options?: Options) {
  return groups('圆片', repeat(a, b), title, hint, why, writing, { direction: 'columns', ...options });
}

export function fact(size: number, n: number, title: string, hint: string, item: TimesItem = '圆片') {
  const rhyme = multiplicationFact(size, n);
  const why = size === n ? '两个乘数相同，交换后还是这一式。' : '把乘数交换，积不变。';
  return groups(item, repeat(size, n), title, hint, rhyme + '。' + why, [rhyme, ...bothWays(size, n)], { direction: 'columns' });
}

export function multiples(size: number, i: number) {
  const six = size === 6, five = size === 5;
  const firstFact = size < 4 ? 0 : size === 4 ? 3 : 5;
  if (i >= firstFact) {
    const n = i - firstFact + 1;
    const hint = ['只有一条，看看一条有几个。', '两条合起来，想想加法。', '在两条的基础上再添一条。', '前两条和后两条各有几个？',
      '比四条多了几个？', '分成两边，每边三条。'][n - 1];
    return fact(size, n, '每' + (six ? '串 6 颗' : '条 ' + size + ' 个点') + '，能编出哪句口诀？',
      six ? hint.replaceAll('条', '串') : hint, six ? '糖葫芦' : '圆片');
  }
  const unit = six ? '串' : five ? '盒' : '排', what = six ? '颗山楂' : five ? '只小熊' : '个汤圆';
  if ((five || six) && !i) return groups(five ? '小熊' : '糖葫芦', [size], '添一' + unit + '，多了多少？',
    '先数一' + unit + '。', '每次多' + num(size) + what + '。', '每' + unit + ' ' + size + ' ' + what + '。', { direction: six ? 'columns' : 'piles' });
  const n = i + (five ? 1 : 2);
  return groups(six ? '糖葫芦' : five ? '小熊' : '汤圆', repeat(size, n),
    '每' + unit + ' ' + size + ' ' + what + '，' + n + ' ' + unit + '呢？', '从前面的总数，再添一' + unit + '。',
    num((n - 1) * size) + '加' + num(size) + '得' + num(n * size) + '。', (n - 1) * size + ' + ' + size + ' = ' + n * size,
    { start: n - 2, direction: five ? 'piles' : six ? 'columns' : 'rows' });
}
