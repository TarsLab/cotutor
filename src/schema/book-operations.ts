/**
 * 操作答卷使用书页已有的原笔通道。分割线按网格交点存，算式卡按原题的矢量字形存。
 * 重进时从可见内容反查操作，不保存答案、对错或需要另行同步的卡片序号。
 */
import { timesOperation } from './book-times-tasks.ts';
import { sortingOperation, sortingMark } from './book-sorting-tasks.ts';
import { distanceOperation } from './book-distance-tasks.ts';
import { lengthLessonPlan, campusPlan, sortingPlan, timesLessonPlan, sharingOperation } from './book-activity.ts';
import { demoInk } from './book-formula-ink.ts';
import { reviewCards, reviewPlan, type ReviewQuestion } from './book-review.ts';

export type OperationInk = [number, number][][];
export type Cut = [number, number, number, number];
export type Operation = NonNullable<ReviewQuestion['operation']>;
export const splitGrid = { cols: 4, rows: 2 } as const;
export function operationFor(zone: string): Operation | undefined {
  return reviewPlan(zone)?.operation;
}
export function timesMove(zone: string) {
  const p = timesLessonPlan(zone);
  return p && timesOperation(p.task);
}
export function sortingMove(zone: string) {
  const p = sortingPlan(zone);
  return p && sortingOperation(p.task) ? p.task : undefined;
}
export function isSortingMark(zone: string, cell: string) {
  const p = sortingPlan(zone);
  if (!p) return false;
  const i = p.groups.flat().indexOf(cell.replace(/^\d+\./, ''));
  return i >= 0 && sortingMark(p.task, i);
}
export function distanceMove(zone: string) {
  const p = lengthLessonPlan(zone);
  return p && distanceOperation(p.task);
}
export function campusMove(zone: string) {
  const p = campusPlan(zone);
  return p && p.extra ? p.task : undefined;
}
export const operationPaper = (zone: string) =>
  !!operationFor(zone) || !!sharingOperation(zone) || !!timesMove(zone) || !!sortingMove(zone) || !!campusMove(zone) || !!distanceMove(zone);

type Grid = { cols: number; rows: number };
export function cutInk(cuts: Cut[], grid: Grid = splitGrid): OperationInk {
  const point = (x: number, y: number): [number, number] => [Math.round(1000 * x / grid.cols), Math.round(1000 * y / grid.rows)];
  return cuts.map(([x, y, u, v]) => [point(x, y), point(u, v)]);
}

/** 允许倒着画。外边框、斜线、不在交点上的笔迹不能冒充一次有效操作。 */
export function readCuts(ink: OperationInk = [], grid: Grid = splitGrid): Cut[] {
  const cuts: Cut[] = [];
  for (const stroke of ink) {
    if (stroke.length !== 2) return [];
    const [[l, t], [r, b]] = stroke;
    const cut: Cut = [Math.round(l * grid.cols / 1000), Math.round(t * grid.rows / 1000),
      Math.round(r * grid.cols / 1000), Math.round(b * grid.rows / 1000)];
    const [x, y, u, v] = cut;
    if (Math.min(l, t, r, b) < 0 || Math.max(l, t, r, b) > 1000 || String(cutInk([cut], grid)) !== String(stroke) ||
        !(x === u && y !== v && x > 0 && x < grid.cols || y === v && x !== u && y > 0 && y < grid.rows)) return [];
    cuts.push(cut);
  }
  return cuts;
}

export function cardInk(index: number, cards: readonly string[] = reviewCards): OperationInk {
  const shape = cards[index] && demoInk(cards[index]);
  if (!shape) return [];
  const scale = 960 / Math.max(shape.width, shape.height);
  return shape.ink.map(s => s.map(([x, y]) => [
    Math.round(500 + (x - shape.width / 2) * scale), Math.round(500 + (y - shape.height / 2) * scale),
  ]));
}
export function readCard(ink?: OperationInk, cards: readonly string[] = reviewCards): number {
  if (!ink?.length) return -1;
  const sample = JSON.stringify(ink);
  return cards.findIndex((_, i) => JSON.stringify(cardInk(i, cards)) === sample);
}
