/**
 * 跳格与除法连线的跟学。落点和跳数分别读，沿同一条虚线比较不同动物。
 * 反过来从莲花找荷叶时，按讲稿所指的算式查花，不能假定入口顺序和图上一样。
 */
import type { TrackPlan } from './book-activity.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import type { BookExplanation } from './book-explanation.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import type { PagePart } from './book-squares.ts';

import type { TrackMaterial } from './book-exercise-material.ts';
export const trackColors = ['#d43d72', '#157fb8', '#268245'];
export function trackValues({ finish, runners, printedFirst, comparisons, measures }: TrackMaterial) {
  const marks = runners.flatMap(({ stride }) => Array.from({ length: finish / stride }, (_, i) => stride * (i + 1)));
  return [...marks.slice(Number(printedFirst)), ...[...comparisons, ...measures].map(({ row, end }) => end / runners[row].stride)];
}
export type TrackPicture =
  | { kind: 'tracks'; material: TrackMaterial; row: number; end: number; jump?: true; first?: number }
  | { kind: 'pond'; expressions: string[]; flowers: number[]; leaves: number[]; target: number; reverse: boolean };

export const landing = (row: number, n: number, finish: number): Point => [115 + 648 * n / finish, 68 + 112 * row];
export const leafCenter = (i: number): Point => [80 + i % 6 * 128, i < 6 ? 42 : 298];
export const flowerCenter = (f: number): Point => [220 + f * 180, 170];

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

function jump(material: TrackMaterial, row: number, end: number) {
  const { runners, finish } = material;
  const { stride } = runners[row], before = end - stride;
  const board = layout({ kind: 'tracks', material, row, end, jump: true });
  board.add('jump', swipe(landing(row, before, finish), landing(row, end, finish)), before ? undefined : stride);
  // 一次滑动包含起跳和落地。落点和加法一起揭晓，下一次动手从新落点开始。
  board.show();
  return board;
}

function compare(material: TrackMaterial, { first, row, end }: { first?: number; row: number; end: number }) {
  const { runners, finish } = material;
  const board = layout({ kind: 'tracks', material, first, row, end });
  if (first !== undefined) {
    board.add('swipe', swipe(landing(first, 0, finish), landing(first, end, finish)));
    board.add('group', drag(landing(first, end, finish), landing(row, end, finish)));
  } else board.add('group', tap(...landing(row, end, finish)));
  board.add('count', swipe(landing(row, 0, finish), landing(row, end, finish)), end / runners[row].stride);
  board.show(2);
  return board;
}

function pond(p: Extract<TrackPlan, { layout: 'lotus' }>, i: number) {
  const { expressions, flowers } = p, leaves = p.fields[i];
  const reverse = i >= expressions.length;
  const target = flowers.indexOf(parseArithmetic(expressions[leaves[0]])!.result);
  const board = layout({ kind: 'pond', expressions, flowers, leaves, target, reverse });
  const flower = flowerCenter(target);
  if (!reverse) {
    const leaf = leafCenter(leaves[0]);
    board.add('fact', tap(...leaf));
    board.add('move', drag(leaf, flower));
    board.show(2);
  } else {
    board.add('group', tap(...flower));
    for (const leaf of leaves) board.add('move', drag(flower, leafCenter(leaf)));
    board.show();
  }
  return board;
}

export function trackLayoutSteps(p: TrackPlan, i: number): LessonLayout {
  if (p.layout === 'lotus') return pond(p, i);
  const { runners, finish, comparisons, measures } = p.material;
  for (const [row, { stride }] of runners.entries()) {
    if (i < finish / stride) return jump(p.material, row, (i + 1) * stride);
    i -= finish / stride;
  }
  return compare(p.material, comparisons[i] ?? measures[i - comparisons.length]);
}

// 第一跳的 3 已印好，虽与第二跳共用入口，不能记成已经示范了 6。
// 反查时每一条指引揭示一个新的连接，其余荷叶仍可由孩子独立完成。
export function trackReveal(p: TrackPlan, part: PagePart, step: number): string[] {
  const i = p.starts.indexOf(part.start);
  if (i < 0) return [];
  if (p.layout === 'lotus') return part.cells.slice(0, step);
  if (!i && p.material.printedFirst) return [];
  const { picture, frames } = trackLayoutSteps(p, i);
  if (picture.kind === 'tracks' && picture.jump) {
    const hasPrevious = i > Number(p.material.printedFirst) && picture.end > p.material.runners[picture.row].stride;
    const previous = hasPrevious ? [p.page + '.' + p.groups.flat()[p.fields[i - 1][0]]] : [];
    return step >= 1 ? [...previous, ...part.cells] : previous;
  }
  return step >= frames.length - 1 ? part.cells : [];
}
