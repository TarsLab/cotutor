/**
 * 跳格与除法连线的跟学。落点和跳数分别读，沿同一条虚线比较不同动物。
 * 反过来从莲花找荷叶时，按讲稿所指的算式查花，不能假定入口顺序和图上一样。
 */
import type { TrackPlan } from './book-activity.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import type { BookExplanation } from './book-explanation.ts';
import { layout, legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import { legacyPondWords } from './book-track-v36.ts';
import legacy from './book-track-v36.json' with { type: 'json' };
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import type { PagePart } from './book-squares.ts';

export const runners = [
  { name: '青蛙', stride: 3, color: '#d43d72' },
  { name: '兔子', stride: 6, color: '#157fb8' },
  { name: '袋鼠', stride: 9, color: '#268245' },
];
export const comparisons = [
  { first: 1, row: 0, end: 6 },
  { first: 2, row: 0, end: 9 },
  { first: 2, row: 1, end: 18 },
];
export const measures = [{ row: 0, end: 6 }, { row: 0, end: 9 }, { row: 0, end: 18 }, { row: 1, end: 18 }];
export type TrackPicture =
  | { kind: 'tracks'; row: number; end: number; jump?: true; first?: number }
  | { kind: 'pond'; expressions: string[]; flowers: number[]; leaves: number[]; target: number; reverse: boolean };

export const landing = (row: number, n: number): Point => [115 + 36 * n, 68 + 112 * row];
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

function jump(row: number, end: number) {
  const { stride } = runners[row], before = end - stride;
  const board = layout({ kind: 'tracks', row, end, jump: true });
  board.add('jump', swipe(landing(row, before), landing(row, end)), before ? undefined : stride);
  // 一次滑动包含起跳和落地。落点和加法一起揭晓，下一次动手从新落点开始。
  board.show();
  return board;
}

function compare({ first, row, end }: { first?: number; row: number; end: number }) {
  const board = layout({ kind: 'tracks', first, row, end });
  if (first !== undefined) {
    board.add('swipe', swipe(landing(first, 0), landing(first, end)));
    board.add('group', drag(landing(first, end), landing(row, end)));
  } else board.add('group', tap(...landing(row, end)));
  board.add('count', swipe(landing(row, 0), landing(row, end)), end / runners[row].stride);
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
  for (const [row, { stride }] of runners.entries()) {
    if (i < 18 / stride) return jump(row, (i + 1) * stride);
    i -= 18 / stride;
  }
  return compare(comparisons[i] ?? measures[i - comparisons.length]);
}

export function trackSteps(p: TrackPlan, i: number) {
  if (!p.fields[i]) return [];
  const board = trackLayoutSteps(p, i);
  return legacyFrames(board, board.picture.kind === 'pond' ? legacyPondWords(board.picture) : legacy.tracks[i]);
}

// 第一跳的 3 已印好，虽与第二跳共用入口，不能记成已经示范了 6。
// 反查时每一条指引揭示一个新的连接，其余荷叶仍可由孩子独立完成。
export function trackReveal(p: TrackPlan, part: PagePart, step: number): string[] {
  const i = p.starts.indexOf(part.start);
  if (i < 0) return [];
  if (p.layout === 'lotus') return part.cells.slice(0, step);
  if (!i) return [];
  const { picture, frames } = trackLayoutSteps(p, i);
  if (picture.kind === 'tracks' && picture.jump) {
    const hasPrevious = i > 1 && picture.end > runners[picture.row].stride;
    const previous = hasPrevious ? [p.page + '.' + p.groups.flat()[p.fields[i - 1][0]]] : [];
    return step >= 1 ? [...previous, ...part.cells] : previous;
  }
  return step >= frames.length - 1 ? part.cells : [];
}
