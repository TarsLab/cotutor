/**
 * 单元练习的跟学板书。手势和画面共用坐标，按每次落指揭示一组数量。
 * 等分与排卡在这里给一种演示，孩子自己的操作不从演示继承，也不以手势顺序判分。
 */
import { parseArithmetic } from './book-arithmetic.ts';
import { layout, legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import legacy from './book-review-v36.json' with { type: 'json' };
import { drag, product, quotient, swipe, tap, type Point } from './book-lesson-story.ts';
import { reviewCards, reviewParts, type ReviewQuestion } from './book-review.ts';

export type ReviewPicture = { kind: 'review'; task: ReviewQuestion['task']; index: number };
type Board = ReturnType<typeof layout>;

export const arrayPoint = (row: number, col: number): Point => [112 + 44 * col, 30 + 40 * row];
export const factLines = [product(6, 8), product(8, 6), quotient(48, 6), quotient(48, 8)];
function facts(i: number, { add, show }: Board) {
  const vertical = i === 1 || i === 3;
  const row = swipe(arrayPoint(0, 0), arrayPoint(0, 5)), col = swipe(arrayPoint(0, 0), arrayPoint(7, 0));
  add('swipe', vertical ? col : row, i < 2 ? (vertical ? 8 : 6) : undefined);
  add('group', vertical ? row : col, vertical ? 6 : 8);
  show();
}

export const discX = (group: number) => 66 + group * 80;
function discs(i: number, { add, show }: Board) {
  if (i < 2) {
    const x = discX(i);
    add('swipe', swipe([x, 90], [x, 218]), 3);
    show();
  } else if (i === 2) {
    add('move', drag([746, 218], [746, 292]));
    add('group', swipe([discX(0), 145], [discX(8), 145]), 9);
    show();
  } else {
    add('move', drag([746, 292], [746, 218]));
    show(2);
  }
}

// 每小段 110，正中竖线分成两个正方形。每张板书都从一张未分的纸开始。
export const cutPoint = (x: number, y: number): Point => [68 + 110 * x, 60 + 110 * y];
export const cutLines = (parts: number): [Point, Point][] => {
  const lines = (parts === 2 ? [2] : [1, 2, 3]).map((x): [Point, Point] => [cutPoint(x, 0), cutPoint(x, 2)]);
  if (parts === 8) lines.push([cutPoint(0, 1), cutPoint(4, 1)]);
  return lines;
};
function partition(i: number, { add, show }: Board) {
  for (const [from, to] of cutLines(reviewParts[i])) add('move', drag(from, to));
  show();
}

export const cardX = (index: number) => 64 + index * 112;
export const cardValues = reviewCards.map(expression => parseArithmetic(expression)!.result);
export const cardOrder = reviewCards.map((_, i) => i).sort((a, b) => cardValues[a] - cardValues[b]);
function order(i: number, { add, show }: Board) {
  const rank = i - reviewCards.length;
  if (rank < 0) add('fact', tap(cardX(i), 60));
  else add('move', drag([cardX(cardOrder[rank]), 60], [cardX(rank), 247]));
  show();
}

function books(i: number, { add, show }: Board) {
  const x = i ? 160 : 172;
  add('group', swipe([x, 157], [800 - x, 157]));
  add('count', tap(x, 157));
  show(2);
}

export const corner = (bottom: number, back: number, right: number): Point => [100 + 96 * back + 182 * right, 123 + 166 * bottom - 78 * back];
function frame(i: number, { add, show }: Board) {
  if (i < 2) {
    add('swipe', swipe(corner(i, 0, 0), corner(i, 0, 1)));
    add('swipe', swipe(corner(i, 1, 0), corner(i, 1, 1)));
    show();
  } else {
    add('group', swipe([496, 45], [727, 45]));
    add('count', swipe([496, 45], [496, 289]), 5);
    show(2);
  }
}

function cube(i: number, { add, show }: Board) {
  if (i === 0) {
    add('group', swipe([452, 68], [452, 168]));
    show();
  } else if (i === 1) {
    add('move', drag([209, 170], [553, 170]));
    add('group', swipe([452, 89], [704, 89]));
    show(2);
  } else {
    add('fact', tap(583, 170));
    add('move', drag([209, 170], [583, 170]));
    show(2);
  }
}

function reverse(i: number, { add, show }: Board) {
  if (!i) add('move', drag([625, 165], [460, 165]));
  else if (i === 1) add('move', drag([165, 165], [274, 165]));
  else add('group', swipe([224, 165], [460, 165]));
  show(i ? 2 : 1);
}

function balls(i: number, { add, show }: Board) {
  if (i === 0 || i === 2) {
    const n = i ? 4 : 3;
    add('count', swipe([389, 169], [389 + (n - 1) * 98, 169]), n);
    show();
  } else if (i === 1) {
    add('group', swipe([92, 136], [92, 262]));
    add('count', swipe([92, 64], [708, 64]));
    show(2);
  } else {
    add('group', swipe([52, 40], [316, 40]));
    add('count', swipe([52, 40], [52, 300]), 6);
    show(2);
  }
}

function reflection(i: number, { add, show }: Board) {
  if (!i) {
    add('fact', tap(400, 168));
    show();
  } else if (i === 1) {
    add('move', drag([487, 90], [313, 246]));
    show(2);
  } else {
    add('move', drag([145, 168], [400, 168]));
    add('move', drag([400, 168], [655, 168]));
    show();
  }
}

const actions = { facts, discs, partition, order, books, frame, cube, reverse, balls, reflection };

export function reviewLayoutSteps({ task }: ReviewQuestion, index: number): LessonLayout {
  const board = layout({ kind: 'review', task, index });
  actions[task](index, board);
  return board;
}

export function reviewSteps(plan: ReviewQuestion, index: number) {
  return legacyFrames(reviewLayoutSteps(plan, index), legacy[plan.task][index]);
}
