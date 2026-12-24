/**
 * 单元复习的跟学。比较色带、给口诀排队、从交叉点找除法，都用板书的行列定位手势。
 * 除法表的主线只讲整理和观察，单格求助也走同一套坐标、配音和末帧示范。
 */
import type { StudyPlan } from './book-activity.ts';
import { bandSizes, divisionPositions, triangleCells, type StudyTask } from './book-study.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import { layout, legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import legacy from './book-study-v36.json' with { type: 'json' };

export type StudyPicture = { kind: 'study'; task: StudyTask; index: number };
type Board = ReturnType<typeof layout>;
export const bandY = (row: number) => 50 + row * 79;
export const bandX = (size: number, segment: number) => 18 + 24 * size * (segment + .5);
export const triangleAt = (row: number, col: number): Point => [56 + 86 * (col - 1), 24 + 36 * (row - 1)];
export const tableAt = (row: number, col: number): Point => [43 + 79 * col, 20 + 33 * row];
// 猜算式从这一格开始，遮挡、找行列的箭头与演示结束时的选中格要一致。
export const guessCell: [number, number] = [4, 3];
// 贴着得数起手，落到另一张卡的空格。三个例子里的数字长短不同。
export const cardMove = (division: boolean, check: boolean) => drag(
  [division ? 454 : check ? 467 : 436, 76], [division ? 226 : check ? 330 : 486, 233]);
const blanks = divisionPositions();
export const divisionTarget = (index: number) => blanks[index - 2];

function bands(i: number, { add, show }: Board) {
  const row = Math.floor(i / 2), size = bandSizes[row], pieces = 16 / size, y = bandY(row);
  if (i % 2) add('move', drag([510, y], [696, y]));
  else if (pieces === 1) add('group', tap(bandX(size, 0), y));
  else add('swipe', swipe([bandX(size, 0), y], [bandX(size, pieces - 1), y]), pieces);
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

function recall(i: number, { add, show }: Board) {
  if (i === 0) add('fact', cardMove(false, false));
  else if (i === 1) add('move', cardMove(false, true));
  else add('move', i === 2 ? drag([728, 173], [604, 173]) : drag([676, 173], [757, 173]));
  show(i === 0 ? 2 : 1);
}

function triangle(i: number, { add, show }: Board) {
  if (i === 0) {
    add('swipe', swipe(triangleAt(7, 1), triangleAt(7, 3)));
  } else if (i <= triangleCells.length) {
    const [r, c] = triangleCells[i - 1];
    add('swipe', swipe(triangleAt(r, c - 1), triangleAt(r, c)));
  } else if (i === 5) {
    add('move', drag(triangleAt(1, 1), triangleAt(9, 1)));
    add('group', tap(...triangleAt(5, 3)));
  } else if (i === 6) {
    add('swipe', swipe(triangleAt(6, 1), triangleAt(6, 6)), 6);
  } else if (i === 7) {
    add('swipe', swipe(triangleAt(6, 6), triangleAt(9, 6)), 4);
  } else {
    add('move', drag(triangleAt(3, 2), triangleAt(2, 3)));
    add('fact', tap(...triangleAt(6, 6)));
  }
  show();
}

function table(i: number, { add, show }: Board) {
  const target = divisionTarget(i);
  if (i === 0) {
    add('move', cardMove(true, false));
    add('fact', tap(540, 233));
    show(2);
  } else if (i === 1) {
    add('swipe', swipe(tableAt(1, 1), tableAt(1, 4)));
    add('swipe', swipe(tableAt(1, 1), tableAt(4, 1)));
    show();
  } else if (target) {
    const [r, c] = target;
    add('swipe', swipe(tableAt(r, 0), tableAt(r, c)));
    // 第一行紧挨表头，手指会挡住整个箭头，直接点交叉点。
    if (r === 1) add('fact', tap(...tableAt(r, c)));
    else add('swipe', swipe(tableAt(0, c), tableAt(r, c)));
    show();
  } else if (i === 72) {
    add('swipe', swipe(tableAt(2, 2), tableAt(2, 7)));
    add('swipe', swipe(tableAt(2, 2), tableAt(7, 2)));
    show();
  } else if (i === 73) {
    add('fact', tap(...tableAt(6, 5)));
    show();
  } else if (i === 74) {
    add('swipe', swipe(tableAt(6, 4), tableAt(6, 6)));
    show(2);
  } else {
    add('swipe', swipe(tableAt(5, 5), tableAt(7, 5)));
    show(2);
  }
}

function hideCell(i: number, { add, show }: Board) {
  const [row, col] = guessCell, cell = tableAt(row, col);
  if (i === 0) add('group', tap(...cell));
  else {
    add('swipe', swipe(cell, tableAt(row, 0)));
    add('swipe', swipe(cell, tableAt(0, col)));
    add('fact', tap(...cell));
  }
  show();
}

const actions = { bands, symbols, history, recall, triangle, divisionTable: table, hideCell };

export function studyLayoutSteps({ task }: StudyPlan, index: number): LessonLayout {
  const board = layout({ kind: 'study', task, index });
  actions[task](index, board);
  return board;
}

export function studySteps(plan: StudyPlan, index: number) {
  return legacyFrames(studyLayoutSteps(plan, index), legacy[plan.task][index]);
}
