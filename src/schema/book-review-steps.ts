/**
 * 单元练习的跟学板书。手势和画面共用坐标，按每次落指揭示一组数量。
 * 等分与排卡在这里给一种演示，孩子自己的操作不从演示继承，也不以手势顺序判分。
 */
import type { Operation } from './book-operations.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';
import { drag, product, quotient, swipe, tap, type Point } from './book-lesson-story.ts';
import type { Material, TaskMaterial } from './book-exercise-material.ts';
import { cardRanking, rectangles, type ReviewQuestion } from './book-review.ts';

type ReviewData = TaskMaterial<Exclude<ReviewQuestion['task'], 'partition' | 'order'>>;
type Grid = Extract<Operation, { kind: 'partition' }>;
type Order = Extract<Operation, { kind: 'order' }>;
export type ReviewPicture = { kind: 'review'; index: number } & (ReviewData |
  { task: 'partition'; operation: Grid } | { task: 'order'; operation: Order });
type Board = ReturnType<typeof layout>;

export function factLayout({ cols, rows }: Material['facts']) {
  const dx = Math.min(44, 268 / (cols - 1)), dy = Math.min(40, 280 / (rows - 1));
  const point = (row: number, col: number): Point => [112 + dx * col, 30 + dy * row];
  const lines = [product(cols, rows), product(rows, cols), quotient(cols * rows, cols), quotient(cols * rows, rows)];
  return { point, lines, dx, dy };
}
function facts(i: number, { add, show }: Board, m: Material['facts']) {
  const { cols, rows } = m, { point } = factLayout(m);
  const vertical = i === 1 || i === 3;
  const row = swipe(point(0, 0), point(0, cols - 1)), col = swipe(point(0, 0), point(rows - 1, 0));
  add('swipe', vertical ? col : row, i < 2 ? (vertical ? rows : cols) : undefined);
  add('group', vertical ? row : col, vertical ? cols : rows);
  show();
}

export const discX = (group: number, sets: number) => 66 + group * 640 / (sets - 1);
function discs(i: number, { add, show }: Board, { sets }: Material['discs']) {
  if (i < 2) {
    const x = discX(i, sets);
    add('swipe', swipe([x, 90], [x, 218]), 3);
    show();
  } else if (i === 2) {
    add('move', drag([764, 218], [764, 292]));
    add('group', swipe([discX(0, sets), 145], [discX(sets - 1, sets), 145]), sets);
    show();
  } else {
    add('move', drag([764, 292], [764, 218]));
    show(2);
  }
}

// 演示和原页都按网格坐标定位。各方向等比缩放，正方形不能被拉成长方形。
export function partitionLayout(grid: Grid, index: number) {
  const { cols, rows } = grid, parts = grid.parts[index];
  const [shape, alternate] = rectangles(grid, parts);
  const { across, down } = shape;
  const unit = Math.min(440 / cols, 220 / rows);
  const point = (col: number, row: number): Point => [288 + (col - cols / 2) * unit, 170 + (row - rows / 2) * unit];
  const lines: [Point, Point][] = [];
  for (let i = 1; i < across; i++) lines.push([point(i * cols / across, 0), point(i * cols / across, rows)]);
  for (let i = 1; i < down; i++) lines.push([point(0, i * rows / down), point(cols, i * rows / down)]);
  return { point, parts, lines, across, alternate, width: cols * unit / across, height: rows * unit / down };
}

export function orderLayout({ cards, direction }: Order) {
  const { values, order } = cardRanking(cards, direction)!;
  const gap = Math.min(112, 784 / cards.length);
  const x = (i: number) => 400 + (i - (cards.length - 1) / 2) * gap;
  return { values, order, x, gap };
}
function order(op: Order, i: number, { add, show }: Board) {
  const { x, order } = orderLayout(op), rank = i - order.length;
  if (rank < 0) add('fact', tap(x(i), 60));
  else add('move', drag([x(order[rank]), 60], [x(rank), 247]));
  show();
}

export const bookX = (groups: number, i: number) => 400 + (i - (groups - 1) / 2) * Math.min(240, 680 / groups);
function books(i: number, { add, show }: Board, m: Material['books']) {
  const x = bookX(i ? m.people : m.teams, 0);
  add('group', swipe([x, 157], [800 - x, 157]));
  add('count', tap(x, 157));
  show(2);
}

export const corner = (bottom: number, back: number, right: number): Point => [100 + 96 * back + 182 * right, 123 + 166 * bottom - 78 * back];
function frame(i: number, { add, show }: Board, { connectors }: Material['frame']) {
  if (i < 2) {
    add('swipe', swipe(corner(i, 0, 0), corner(i, 0, 1)));
    add('swipe', swipe(corner(i, 1, 0), corner(i, 1, 1)));
    show();
  } else {
    add('group', swipe([496, 45], [727, 45]));
    add('count', swipe([496, 45], [496, 289]), connectors / 8);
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

export const ballX = (n: number, i: number) => 389 + i * Math.min(98, 350 / (n - 1));
function balls(i: number, { add, show }: Board, m: Material['balls']) {
  if (i === 0 || i === 2) {
    const n = i ? m.basket : m.football;
    add('count', swipe([389, 169], [ballX(n, n - 1), 169]), n);
    show();
  } else if (i === 1) {
    add('group', swipe([92, 136], [92, 262]));
    add('count', swipe([92, 64], [708, 64]));
    show(2);
  } else {
    add('group', swipe([52, 40], [316, 40]));
    add('count', swipe([52, 40], [52, 300]), m.football * m.footballs / m.basket);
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

export function reviewLayoutSteps(p: ReviewQuestion, index: number): LessonLayout {
  const data = p.task === 'partition' ? { task: p.task, operation: p.operation }
    : p.task === 'order' ? { task: p.task, operation: p.operation } : { task: p.task, material: p.material } as ReviewData;
  const board = layout({ kind: 'review', index, ...data });
  switch (p.task) {
    case 'facts': facts(index, board, p.material); break;
    case 'discs': discs(index, board, p.material); break;
    case 'books': books(index, board, p.material); break;
    case 'frame': frame(index, board, p.material); break;
    case 'balls': balls(index, board, p.material); break;
    case 'cube': cube(index, board); break;
    case 'reverse': reverse(index, board); break;
    case 'reflection': reflection(index, board); break;
    case 'partition':
      for (const [from, to] of partitionLayout(p.operation, index).lines) board.add('move', drag(from, to));
      board.show();
      break;
    case 'order': order(p.operation, index, board); break;
  }
  return board;
}
