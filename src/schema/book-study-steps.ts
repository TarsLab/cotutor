/**
 * 单元复习的跟学。比较色带、给口诀排队、从交叉点找除法，都用板书的行列定位手势。
 * 除法表的主线只讲整理和观察，单格求助也走同一套坐标、配音和末帧示范。
 */
import type { StudyData, StudyMaterial } from './book-study-source.ts';
import { overview, divisionPositions } from './book-study.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';

export type StudyPicture = { kind: 'study'; index: number } & StudyData;
type Board = ReturnType<typeof layout>;
export const bandY = (row: number) => 50 + row * 79;
export const bandX = (pieces: number, segment: number) => 18 + 384 / pieces * (segment + .5);
export const triangleAt = (row: number, col: number): Point => [56 + 86 * (col - 1), 24 + 36 * (row - 1)];
export const tableAt = (row: number, col: number): Point => [43 + 79 * col, 20 + 33 * row];
// 贴着得数起手，落到另一张卡的空格。三个例子里的数字长短不同。
export const cardMove = (division: boolean, check: boolean) => drag(
  [division ? 454 : check ? 467 : 436, 76], [division ? 226 : check ? 330 : 486, 233]);
export const divisionTarget = (m: StudyMaterial['divisionTable'], index: number) => divisionPositions(m)[index - 2];

function bands(i: number, { add, show }: Board, m: StudyMaterial['bands']) {
  const row = Math.floor(i / 2), pieces = m.total / m.sizes[row], y = bandY(row);
  if (i % 2) add('move', drag([510, y], [696, y]));
  else if (pieces === 1) add('group', tap(bandX(pieces, 0), y));
  else add('swipe', swipe([bandX(pieces, 0), y], [bandX(pieces, pieces - 1), y]), pieces);
  show();
}

function symbols(i: number, { add, show }: Board) {
  switch (i) {
    case 0: add('fact', tap(79, 100)); break;
    case 1: add('move', drag([79, 100], [79, 236])); break;
    case 2: add('group', swipe([471, 100], [599, 100])); break;
    case 3: add('move', drag([471, 100], [471, 236])); break;
  }
  show();
}

function history(i: number, { add, show }: Board) {
  if (i) add('fact', tap(570, i * 94 - 18));
  else add('swipe', swipe([249, 68], [249, 272]));
  show();
}

export const groupX = (j: number) => 100 + 72 * j;
export function groupMove(groups: number, plus: boolean) {
  return drag([plus ? 728 : groupX(groups), 173], [plus ? groupX(groups - 1) : 757, 173]);
}

function recall(i: number, { add, show }: Board, m: StudyMaterial['recall']) {
  if (i === 0) add('fact', cardMove(false, false));
  else if (i === 1) add('move', cardMove(false, true));
  else add('move', groupMove(m.groups, i === 2));
  show(i === 0 ? 2 : 1);
}

function triangle(i: number, { add, show }: Board, { gaps, focus, swap }: StudyMaterial['triangle']) {
  if (i === 0) {
    const [r, c] = gaps[0];
    add('swipe', swipe(triangleAt(r, 1), triangleAt(r, c - 1)));
  } else if (i <= gaps.length) {
    const [r, c] = gaps[i - 1];
    add('swipe', swipe(triangleAt(r, c - 1), triangleAt(r, c)));
  } else if (i === 5) {
    add('move', drag(triangleAt(1, 1), triangleAt(9, 1)));
    add('group', tap(...triangleAt(5, 3)));
  } else if (i === 6) {
    add('swipe', swipe(triangleAt(focus, 1), triangleAt(focus, focus)), focus);
  } else if (i === 7) {
    add('swipe', swipe(triangleAt(focus, focus), triangleAt(9, focus)), 10 - focus);
  } else {
    add('move', drag(triangleAt(...swap), triangleAt(swap[1], swap[0])));
    add('fact', tap(...triangleAt(focus, focus)));
  }
  show();
}

function table(i: number, { add, show }: Board, m: StudyMaterial['divisionTable']) {
  const target = divisionTarget(m, i), last = overview(m);
  const { cross: [row, col], scan: [start, end] } = m;
  if (i === 0) {
    add('move', cardMove(true, false));
    add('fact', tap(540, 233));
    show(2);
  } else if (i === 1) {
    add('swipe', swipe(tableAt(1, 1), tableAt(1, m.lead)));
    add('swipe', swipe(tableAt(1, 1), tableAt(m.lead, 1)));
    show();
  } else if (target) {
    const [r, c] = target;
    add('swipe', swipe(tableAt(r, 0), tableAt(r, c)));
    // 第一行紧挨表头，手指会挡住整个箭头，直接点交叉点。
    if (r === 1) add('fact', tap(...tableAt(r, c)));
    else add('swipe', swipe(tableAt(0, c), tableAt(r, c)));
    show();
  } else if (i === last) {
    add('swipe', swipe(tableAt(start, start), tableAt(start, end)));
    add('swipe', swipe(tableAt(start, start), tableAt(end, start)));
    show();
  } else if (i === last + 1) {
    add('fact', tap(...tableAt(row, col)));
    show();
  } else if (i === last + 2) {
    add('swipe', swipe(tableAt(row, col - 1), tableAt(row, col + 1)));
    show(2);
  } else {
    add('swipe', swipe(tableAt(row - 1, col), tableAt(row + 1, col)));
    show(2);
  }
}

function hideCell(i: number, { add, show }: Board, m: StudyMaterial['hideCell']) {
  const [row, col] = m.cell, cell = tableAt(row, col);
  if (i === 0) add('group', tap(...cell));
  else {
    add('swipe', swipe(cell, tableAt(row, 0)));
    add('swipe', swipe(cell, tableAt(0, col)));
    add('fact', tap(...cell));
  }
  show();
}

export function studyLayoutSteps(p: StudyData, index: number): LessonLayout {
  const board = layout({ kind: 'study', task: p.task, material: p.material, index } as StudyPicture);
  switch (p.task) {
    case 'bands': bands(index, board, p.material); break;
    case 'symbols': symbols(index, board); break;
    case 'history': history(index, board); break;
    case 'recall': recall(index, board, p.material); break;
    case 'triangle': triangle(index, board, p.material); break;
    case 'divisionTable': table(index, board, p.material); break;
    case 'hideCell': hideCell(index, board, p.material); break;
  }
  return board;
}
