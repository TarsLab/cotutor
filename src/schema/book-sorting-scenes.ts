/**
 * 分类教具的摆放与动作。先按材料下标分组，后算坐标，保证同一粒纽扣、
 * 同一片叶子在堆里、表里和手指下面都能对上。读图只数实心圈。
 */
import { drag, num, story, swipe, tap, type Point } from './book-lesson-story.ts';
import type { SortingTask } from './book-sorting-tasks.ts';
import { vehicles, votes } from './book-sorting-material.ts';

export type SortItem = Exclude<SortingTask, 'pairs' | 'journal' | 'votes'> | 'dots';
type Set = { item: SortItem; names: string[]; ids: number[]; bins: number[][] };
type Compare = { view: 'look'; item: SortItem; ids: number[]; notes: string[] };
type Move = { view: 'sort'; set: Set };
type Chart = { view: 'chart'; set: Set; columns: number[]; capacity: number; ready: boolean; compare: boolean };
type Pairs = { view: 'pairs'; picks: number[]; tryOn: boolean };
type Road = { view: 'road'; row: number };
export type SortingPicture = { kind: 'sorting' } & (Compare | Move | Chart | Pairs | Road);
type Writing = string | string[];
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export function partition(item: SortItem, names: string[], keys: string[], ids = range(keys.length)): Set {
  return { item, names, ids, bins: names.map(name => ids.filter(i => keys[i] === name)) };
}
const line = (total: number, i: number, gap: number) => 400 + (i - (total - 1) / 2) * gap;
export const lookAt = (n: number, i: number): Point => [line(n, i, Math.min(310, 752 / n)), 125];
export function look(item: SortItem, ids: number[], notes: string[], title: string, hint: string, why: string, demo: Writing) {
  const { frames, add, show } = story(title, { kind: 'sorting', view: 'look', item, ids, notes });
  add('ready', hint, hint, ids.length === 1 ? tap(...lookAt(1, 0)) : swipe(lookAt(ids.length, 0), lookAt(ids.length, ids.length - 1)));
  show(why, why, ...[demo].flat());
  return frames;
}

// 原图放上半幅，拖动每种的第一件时让同类跟过去，换一类再动下一堆。
export function itemSpot(set: Set, id: number): Point {
  const n = set.ids.length, i = set.ids.indexOf(id), rows = n <= 6 ? 1 : n <= 18 ? 2 : 3;
  const cols = Math.ceil(n / rows), r = Math.floor(i / cols);
  return [line(Math.min(n - r * cols, cols), i % cols, Math.min(152, 752 / cols)), (r + .5) * 180 / rows];
}
export const binX = (n: number, col: number) => line(n, col, 780 / n);
export function binSpot(set: Set, col: number, i: number): Point {
  const n = set.bins[col].length, width = 780 / set.bins.length - 16;
  const rows = Math.min(2, Math.ceil(n * (set.item === 'differences' ? 92 : 54) / width)), cols = Math.ceil(n / rows);
  const gap = Math.min(width / cols, set.item === 'differences' ? 110 : 70);
  const r = Math.floor(i / cols);
  return [binX(set.bins.length, col) + line(Math.min(n - cols * r, cols), i % cols, gap) - 400, 231 + (r + .5) * 96 / rows];
}
export function sort(set: Set, title: string, hints: string[], why: string, demo: Writing) {
  const { frames, add, show } = story(title, { kind: 'sorting', view: 'sort', set });
  set.bins.forEach(([id], i) => add('move', hints[i], hints[i], drag(itemSpot(set, id), binSpot(set, i, 0))));
  show(why, why, ...[demo].flat());
  return frames;
}

export const voteSet: Set = {
  item: 'dots', names: votes.map(([name]) => name), ids: [], bins: votes.map(([, n]) => range(n)),
};
export function plotSpot(set: Set, i: number): Point {
  const cols = set.ids.length > 12 ? 4 : 3, rows = Math.ceil(set.ids.length / cols);
  return [30 + (i % cols + .5) * 320 / cols, 14 + (Math.floor(i / cols) + .5) * 308 / rows];
}
export function dotAt(p: Chart, col: number, row: number): Point {
  const size = p.set.ids.length ? 396 : 744;
  return [776 - size + (col + .5) * size / p.set.bins.length, 274 - row * (236 / (p.capacity - 1))];
}
export function chart(set: Set, columns: number[], title: string, hint: string, why: string, demo: Writing, compare = false) {
  const capacity = set === voteSet ? 8 : set.item === 'leaves' ? 6 : Math.max(3, ...set.bins.map(row => row.length));
  const picture: Chart = { view: 'chart', set, capacity, columns, ready: compare || set === voteSet, compare };
  const { frames, add, show } = story(title, { kind: 'sorting', ...picture });
  if (compare) {
    const from = dotAt(picture, columns[0], 0), to = dotAt(picture, columns.at(-1)!, 0);
    add('swipe', hint, hint, swipe(from, to));
  } else {
    for (const col of columns) {
      const n = set.bins[col].length, from = dotAt(picture, col, 0);
      const text = columns.length === 1 ? hint : '数一数' + set.names[col] + '这一列。';
      // 从空图开始时，手势只指整列。把箭头画到最后一个要涂的圈就会提前给出个数。
      add('count', text, text, swipe(from, dotAt(picture, col, (picture.ready ? n : capacity) - 1)));
      frames.at(-1)!.counts = range(n).map(j => num(j + 1));
    }
  }
  show(why, why, ...[demo].flat());
  return frames;
}

export const pairAt = (i: number): Point => [144 + (i % 2) * 255, 48 + Math.floor(i / 2) * 81];
export const shirtAt: Point = [664, 168];
export function pairs(i: number) {
  const picks = [[0, 2], [0, 2, 1], [5], [4, 5]][i], tryOn = i >= 2;
  const title = ['红方扣还可以怎样分？', '先按颜色分还是先按形状分？', '这里的纽扣够做一件衣服吗？', '需要两粒一样的纽扣，有几种选择？'][i];
  const hints = [
    ['看看第一格每粒有几个孔。', '再看下面一格。'],
    ['先找红色里的方扣。', '孔数不同的红方扣也要找。', '红圆扣要放在里面吗？'],
    ['找同样的纽扣，试试能不能配成一对。'],
    ['同一格够两粒就算一种。', '这一格也够两粒吗？'],
  ][i];
  const { frames, add, show } = story(title, { kind: 'sorting', view: 'pairs', picks, tryOn });
  picks.forEach((slot, j) => add(tryOn ? 'move' : 'ready', hints[j], hints[j],
    tryOn ? drag(pairAt(slot), shirtAt) : tap(...pairAt(slot))));
  const why = ['一格四孔，另一格两孔。每格里的纽扣都一样。', '红圆扣的形状不同。两种顺序找到的红方扣一样。',
    '蓝圆四孔只有一粒，别格的样子不同。', '只有蓝圆四孔不够。够两粒的每格只算一种。'][i];
  show(why, why, ['按孔数接着分，共 8 类。', '先分哪样都能得到 8 类。', '1 粒，不够。', '8 − 1 = 7（种）'][i]);
  return frames;
}

export const roadAt = (i: number): Point => [121 + 186 * (i % 4), 88 + Math.floor(i / 4) * 162];
export function road(row: number) {
  const { frames, add, show } = story('只圈平时在路上开的车', { kind: 'sorting', view: 'road', row });
  const first = 4 * row;
  add('swipe', '从左到右逐个看', row ? '有轮子就一定在路上开吗？' : '客车和直升机，谁在路上开？',
    swipe(roadAt(first), roadAt(first + 3)));
  frames[0].counts = vehicles.slice(first, first + 4);
  if (row) show('下排只有面包车', '飞机在空中飞，船在水上走。上排三辆，加下排一辆。', '3 + 1 = 4（辆）');
  else show('直升机在空中飞', '上排圈客车、货车和小汽车。', '上排 3 辆车。');
  return frames;
}
