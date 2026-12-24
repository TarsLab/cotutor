/**
 * 复习与关联的逐问跟学。相邻板书沿用同一组对象，只改变所求的量、看的方向或分类标准。
 * 按动作安排讲词和计数，末帧的示范只用于回看。乘法表里的除法示例只记实际展示的三式。
 */
import { productPairs, type ConnectionPlan } from './book-connections.ts';
import { drag, swipe, tap, type Action, type Point } from './book-lesson-story.ts';
import { layout, legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import legacy from './book-connections-v36.json' with { type: 'json' };
import type { PagePart } from './book-squares.ts';

type Topic = ConnectionPlan['task'];
export type ConnectionPicture = { kind: 'connections'; task: Topic; index: number };
type Board = { act(action: Action, counts?: number): void; show(demo?: number): void };

export const nodeAt = (id: number): Point => [105 + id % 2 * 590, id < 2 ? 57 : 279];
function network(i: number, { act, show }: Board) {
  if (i === 0) {
    act(swipe(nodeAt(0), nodeAt(1)));
    act(swipe(nodeAt(2), nodeAt(3)));
    show();
  } else if (i === 1) {
    act(drag(nodeAt(0), nodeAt(1)));
    show(2);
  } else if (i === 2 || i === 3) {
    const hide = i === 2;
    act(tap(hide ? 612 : 312, 191));
    act(swipe([647, 95], [153, 95]));
    show(2);
  } else if (i === 4) {
    act(swipe([260, 166], [539, 166]));
    show(2);
  } else if (i === 5) {
    act(swipe([245, 166], [555, 166]), 3);
    act(drag(nodeAt(0), nodeAt(2)));
    show(2);
  } else if (i === 6) {
    act(drag([520, 170], [520, 276]));
    show();
  } else if (i === 7) {
    act(swipe([245, 166], [555, 166]), 3);
    act(drag(nodeAt(1), nodeAt(3)));
    show(2);
  } else {
    act(drag(nodeAt(2), nodeAt(3)));
    show(3);
  }
}

export const dotAt = (r: number, c: number, cols = 3): Point => [213 + (c - (cols - 1) / 2) * 94, 106 + 128 * r];
function dots(i: number, { act, show }: Board) {
  const column = (c: number) => swipe(dotAt(0, c), dotAt(1, c));
  const row = (r: number, n = 3) => swipe(dotAt(r, 0, n), dotAt(r, n - 1, n));
  if (i === 0) {
    act(row(0), 3);
    show();
  } else if (i === 1) {
    act(column(0));
    act(row(0));
    show();
  } else if (i < 4) {
    const byCol = i === 2;
    act(byCol ? column(0) : row(0), byCol ? 2 : 3);
    act(byCol ? row(0) : column(0), byCol ? 3 : 2);
    show(2);
  } else if (i < 6) {
    const byCol = i === 4, times = byCol ? 3 : 2;
    for (let n = 0; n < times; n++) act(byCol ? column(n) : row(n));
    show(2);
  } else if (i === 6) {
    act(row(0));
    act(column(0));
    show(4);
  } else {
    act(row(0, 4), 4);
    act(row(1, 4));
    show(2);
  }
}

export const priceAt = (i: number): Point => [208 + i * 192, 164];
function priceMap(i: number, { act, show }: Board) {
  const all = swipe(priceAt(0), priceAt(2));
  if (i === 3) act(tap(...priceAt(0)));
  else if (i === 5) act(tap(400, 285));
  else {
    act(all, 3);
    if (!i) act(drag([400, 270], [400, 42]));
  }
  show();
}

export const deskAt = (r: number, c: number): Point => [76 + c * 79, 67 + r * 69];
function desks(i: number, { act, show }: Board) {
  const row = swipe(deskAt(0, 0), deskAt(0, 4)), col = swipe(deskAt(0, 0), deskAt(3, 0));
  if (i === 7) {
    act(col, 4);
    act(row, 5);
  } else if (i === 2 || i === 3 || i === 6) act(col, 4);
  else act(row, 5);
  show();
}

export const poles: Point[] = [[400, 42], [528, 170], [400, 298], [272, 170]];
export const tick = (cm: number) => 100 + cm * 150;

function compass(i: number, { act, show }: Board) {
  if (i === 0) {
    act(swipe([108, 170], [376, 80]));
    act(swipe([108, 170], [376, 260]));
    show();
  } else if (i === 1) {
    act(swipe(poles[0], poles[2]));
    act(swipe(poles[1], poles[3]));
    show(2);
  } else if (i === 2) {
    for (const n of [2, 3, 0, 1]) act(tap(...poles[n]));
    show();
  } else if (i === 3) {
    act(drag(poles[0], poles[1]));
    show();
  } else if (i === 4) {
    act(tap(210, 159));
    act(tap(586, 159));
    show();
  } else if (i === 5) {
    act(swipe([tick(0), 105], [tick(3), 105]));
    show();
  } else {
    act(swipe([112, 170], [688, 170]), 5);
    show();
  }
}

export const library: Point = [185, 234], printer: Point = [386, 234];
export const north: Point = [709, 83];

function route(i: number, { act, show }: Board) {
  if (i === 0) {
    act(tap(...library));
  } else if (i === 1) {
    act(tap(...north));
    act(swipe([650, 83], [768, 83]));
  } else if (i === 2) {
    act(swipe(library, printer));
  } else if (i === 3) {
    for (const end of [0, 3]) act(swipe([tick(end), 88], [tick(end), 210]));
  } else if (i === 4) {
    act(swipe([tick(0), 88], [tick(1), 88]));
    act(swipe([tick(1), 88], [tick(3), 88]), 3);
  } else {
    act(swipe([96, 263], [704, 263]));
  }
  show();
}

export const buttonCell = (r: number, c: number): Point => [260 + 280 * c, 90 + 160 * r];
function buttons(i: number, { act, show }: Board) {
  const row = (r: number) => swipe(buttonCell(r, 0), buttonCell(r, 1));
  const col = (c: number) => swipe(buttonCell(0, c), buttonCell(1, c));
  if (!i) {
    act(row(0));
    act(col(0));
  } else if (i <= 2) {
    act(tap(...buttonCell(i - 1, 0)));
    act(tap(...buttonCell(i - 1, 1)));
  } else if (i === 3) {
    act(row(0));
    act(row(1));
  } else {
    act(col(0));
    act(col(1));
  }
  show();
}

export const column = (c: number) => 53 + c * 77;
export const rowEnds = (r: number) => r === 1 ? [9] : r === 9 ? [1] : r === 3 || r === 8 ? [1, 9] : [9, 1];
// 大表的局部放大。左上角留给行头和列头，虚线表示略过的行列。
export const patch = (r: number, c: number): Point => [220 + c * 180, 50 + r * 116];
export const windowCell = (r: number, c: number): Point => [502 + c * 130, 107 + r * 123];
function products(i: number, { act, show }: Board) {
  if (i === 0 || i === 10) {
    act(swipe(patch(1, 1), patch(1, 0)));
    act(swipe(patch(1, 1), patch(0, 1)));
    show();
  } else if (i <= 9) {
    for (const end of rowEnds(i)) {
      act(swipe([column(i), 193], [column(end), 193]), Math.abs(end - i) + 1);
    }
    show();
  } else if (i === 11) {
    act(swipe(patch(2, 1), patch(2, 2)));
    act(swipe(patch(1, 1), patch(2, 1)));
    show(2);
  } else if (i === 12) {
    act(swipe(patch(1, 2), patch(2, 2)));
    act(swipe(patch(1, 1), patch(2, 1)));
    show(2);
  } else if (i === 13) {
    act(swipe(patch(2, 2), patch(2, 1)));
    act(swipe(patch(2, 2), patch(1, 2)));
    act(tap(...patch(1, 1)));
    show(2);
  } else if (i === 14) {
    act(swipe(windowCell(0, 1), windowCell(1, 1)));
    act(swipe(windowCell(1, 1), windowCell(1, 0)));
    show(2);
  } else {
    act(tap(146, 84));
    act(tap(146, 247));
    show(3);
  }
}

const actions = { network, dots, priceMap, desks, compass, route, buttons, products };

export function connectionLayoutSteps({ task }: ConnectionPlan, index: number): LessonLayout {
  const board = layout({ kind: 'connections', task, index });
  function act(action: Action, counts?: number) {
    const phase = action.gesture === 'tap' ? 'fact' : action.gesture === 'drag' ? 'move' : counts ? 'count' : 'swipe';
    board.add(phase, action, counts);
  }
  actions[task](index, { act, show: board.show });
  return board;
}

export function connectionSteps(plan: ConnectionPlan, index: number) {
  return legacyFrames(connectionLayoutSteps(plan, index), legacy[plan.task][index]);
}

export function connectionReveal(plan: ConnectionPlan, part: PagePart, step: number) {
  const i = plan.starts.indexOf(part.start);
  if (plan.task !== 'products' || step < 1 || !part.cells.length) return [];
  if (i === 15) {
    let at = 0;
    return productPairs().flatMap(([a, b]) => {
      const from = at;
      at += a === b ? 1 : 2;
      return a === 4 && b === 6 || step >= 2 && a === 5 && b === 5 ? part.cells.slice(from, at) : [];
    });
  }
  if (i === 12 && step === 1) return [];
  if (i === 13) return part.cells.slice(Math.max(0, 3 - step));
  if (i <= 9 && step === 1) return rowEnds(i)[0] === 1 ? part.cells.slice(0, i - 1) : part.cells.slice(i - 1);
  return part.cells;
}
