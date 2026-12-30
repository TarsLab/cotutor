/**
 * 逐问编排和舞台共用的坐标。猜数、数轴和跳格按这里的格位命中，
 * 学过的图组在上方回看时仍沿用原来那一列。
 */
import type { BookExplanation } from './book-explanation.ts';
import type { MultiplesPlan, TrackPlan } from './book-activity.ts';
import type { Point } from './book-lesson-story.ts';

// 日历每一行的纵坐标。舞台按相邻行的中点划分命中范围。
export const weekY = (i: number) => 90 + 51 * i;
export const tableAt = (row: number, col: number): Point => [43 + 79 * col, 20 + 33 * row];

export type MultiplesPicture = {
  kind: 'multiples'; motif: MultiplesPlan['motif']; factor: number; groups: number;
  material?: MultiplesPlan['material']; pattern?: boolean;
};

// 数轴从 0 起跳。表格没有第 0 幅，第一列留给「拼图」「拼板」。
export const multipleX = (factor: number, n: number, table: boolean) =>
  table ? 106.5 + (n - .5) * 679 / factor : 38 + n * 704 / factor;
export const multipleSlot = (factor: number, n: number, table: boolean): Point => [multipleX(factor, n, table), 59];
export const jumpY = 167;

export const landing = (row: number, n: number, finish: number): Point => [115 + 648 * n / finish, 68 + 112 * row];

// 反查和逐片连线共用作答格，不能从答格确定是哪一朵花。只用主讲法中该花自己的触点。
export function pondEntries(p: Extract<TrackPlan, { layout: 'lotus' }>, script: BookExplanation) {
  const reverse = p.starts.slice(p.sequence.length);
  return p.flowers.flatMap(n => {
    const hit = n + '的莲花';
    const start = reverse.find(at => script.methods[0].steps[at]?.hit === hit);
    const box = script.targets?.[hit]?.[0];
    return start !== undefined && box ? [{ hit, start, box }] : [];
  });
}

// 原书归一坐标。线停在花瓣边上，按荷叶位置微微错开，同一朵花能看清多条来线。
export function pondLine(leaf: number, flower: number): [Point, Point] {
  const top = leaf < 6, column = leaf % 6;
  return [[228 + column * 120.5, top ? 131 : 318],
    [357 + flower * 160 + (column - 2.5) * 8, top ? 213 : 252]];
}
