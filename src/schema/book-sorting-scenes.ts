/**
 * 分类教具的摆放与动作。先按材料下标分组，后算坐标，保证同一粒纽扣、
 * 同一片叶子在堆里、表里和手指下面都能对上。读图只数实心圈。
 */
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import type { SortingTask } from './book-sorting-tasks.ts';
import { layout } from './book-lesson-layout.ts';
import type { SortingMaterial } from './book-sorting-source.ts';

type Items = Exclude<SortingTask, 'pairs' | 'journal' | 'votes' | 'vehicles'>;
export type SortSource = { [K in Items]: { item: K; items: SortingMaterial[K]['items'] } }[Items] | { item: 'dots' };
type Set = SortSource & { names: string[]; ids: number[]; bins: number[][] };
type Compare = SortSource & { view: 'look'; ids: number[]; notes: string[] };
type Move = { view: 'sort'; set: Set };
type Chart = { view: 'chart'; set: Set; columns: number[]; capacity: number; ready: boolean; compare: boolean };
type Pairs = { view: 'pairs'; material: SortingMaterial['pairs']; note: string; picks: number[]; tryOn: boolean };
type Road = { view: 'road'; material: SortingMaterial['vehicles']; row: number };
export type SortingPicture = { kind: 'sorting' } & (Compare | Move | Chart | Pairs | Road);
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export function partition(source: SortSource, names: string[], keys: string[], ids = range(keys.length)): Set {
  return { ...source, names, ids, bins: names.map(name => ids.filter(i => keys[i] === name)) };
}
const line = (total: number, i: number, gap: number) => 400 + (i - (total - 1) / 2) * gap;
export const lookAt = (n: number, i: number): Point => [line(n, i, Math.min(310, 752 / n)), 125];
export function look(source: SortSource, ids: number[], notes: string[]) {
  const plan = layout({ kind: 'sorting', view: 'look', ...source, ids, notes });
  plan.add('ready', ids.length === 1 ? tap(...lookAt(1, 0)) : swipe(lookAt(ids.length, 0), lookAt(ids.length, ids.length - 1)));
  plan.show();
  return plan;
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
export function sort(set: Set, demo = 1) {
  const plan = layout({ kind: 'sorting', view: 'sort', set });
  set.bins.forEach(([id], i) => plan.add('move', drag(itemSpot(set, id), binSpot(set, i, 0))));
  plan.show(demo);
  return plan;
}

export function voteSet({ items }: SortingMaterial['votes']): Set {
  return { item: 'dots', names: items.map(([name]) => name), ids: [], bins: items.map(([, n]) => range(n)) };
}
export function plotSpot(set: Set, i: number): Point {
  const cols = set.ids.length > 12 ? 4 : 3, rows = Math.ceil(set.ids.length / cols);
  return [30 + (i % cols + .5) * 320 / cols, 14 + (Math.floor(i / cols) + .5) * 308 / rows];
}
export function dotAt(p: Chart, col: number, row: number): Point {
  const size = p.set.ids.length ? 396 : 744;
  return [776 - size + (col + .5) * size / p.set.bins.length, 274 - row * (236 / (p.capacity - 1))];
}
export function chart(set: Set, columns: number[], compare = false,
  capacity = Math.max(3, ...set.bins.map(row => row.length))) {
  const picture: Chart = { view: 'chart', set, capacity, columns, ready: compare || set.item === 'dots', compare };
  const plan = layout({ kind: 'sorting', ...picture });
  if (compare) {
    const from = dotAt(picture, columns[0], 0), to = dotAt(picture, columns.at(-1)!, 0);
    plan.add('swipe', swipe(from, to));
  } else {
    for (const col of columns) {
      const n = set.bins[col].length, from = dotAt(picture, col, 0);
      // 从空图开始时，手势只指整列。把箭头画到最后一个要涂的圈就会提前给出个数。
      plan.add('count', swipe(from, dotAt(picture, col, (picture.ready ? n : capacity) - 1)), n);
    }
  }
  plan.show();
  return plan;
}

export const pairAt = (i: number): Point => [144 + (i % 2) * 255, 48 + Math.floor(i / 2) * 81];
export const shirtAt: Point = [664, 168];
export function pairs(material: SortingMaterial['pairs'], i: number) {
  const picks = material.picks[i], tryOn = i >= 2;
  const plan = layout({ kind: 'sorting', view: 'pairs', material, picks, tryOn, note: material.notes[i] ?? '' });
  picks.forEach(slot => plan.add(tryOn ? 'move' : 'ready',
    tryOn ? drag(pairAt(slot), shirtAt) : tap(...pairAt(slot))));
  plan.show();
  return plan;
}

export const roadAt = (i: number): Point => [121 + 186 * (i % 4), 88 + Math.floor(i / 4) * 162];
export function road(material: SortingMaterial['vehicles'], row: number) {
  const plan = layout({ kind: 'sorting', view: 'road', material, row });
  const first = 4 * row;
  plan.add('swipe', swipe(roadAt(first), roadAt(first + 3)), 4);
  plan.show();
  return plan;
}
