/**
 * 复习与关联的逐问跟学。相邻板书沿用同一组对象，只改变所求的量、看的方向或分类标准。
 * 按动作安排讲词和计数，末帧的示范只用于回看。乘法表里的除法示例只记实际展示的三式。
 */
import type { ConnectionData, ConnectionMaterial } from './book-study-source.ts';
import { cornerOrder, productPairs, productWindows, matchesWindow, type ConnectionPlan, type Products } from './book-connections.ts';
import { drag, swipe, tap, type Action, type Point } from './book-lesson-story.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';
import type { PagePart } from './book-squares.ts';

export type ConnectionPicture = { kind: 'connections'; index: number; corner?: [number, number] } & ConnectionData;
type Board = { act(action: Action, counts?: number): void; show(demo?: number): void };

export const nodeAt = (id: number): Point => [105 + id % 2 * 590, id < 2 ? 57 : 279];
export const splitWidth = (part: number, total: number, width: number, min: number) =>
  Math.max(min, Math.min(width - min, Math.round(width * part / total)));
function network(i: number, { act, show }: Board, m: ConnectionMaterial['network']) {
  if (i === 0) {
    act(swipe(nodeAt(0), nodeAt(1)));
    act(swipe(nodeAt(2), nodeAt(3)));
    show();
  } else if (i === 1) {
    act(drag(nodeAt(0), nodeAt(1)));
    show(2);
  } else if (i === 2 || i === 3) {
    const hide = i === 2;
    const split = splitWidth(m.parts[0], m.parts[0] + m.parts[1], 600, 120);
    act(tap((hide ? 400 : 100) + split / 2, 191));
    act(swipe([647, 95], [153, 95]));
    show(2);
  } else if (i === 4) {
    act(swipe([260, 166], [539, 166]));
    show(2);
  } else if (i === 5) {
    act(swipe([245, 166], [555, 166]), m.groups);
    act(drag(nodeAt(0), nodeAt(2)));
    show(2);
  } else if (i === 6) {
    const x = 400 + splitWidth(m.stock - m.used, m.stock, 620, 210) / 2;
    act(drag([x, 170], [x, 276]));
    show();
  } else if (i === 7) {
    act(swipe([245, 166], [555, 166]), m.groups);
    act(drag(nodeAt(1), nodeAt(3)));
    show(2);
  } else {
    act(drag(nodeAt(2), nodeAt(3)));
    show(3);
  }
}

export const dotPitch = (cols: number) => Math.min(94, 310 / (cols - 1));
export const dotAt = (r: number, c: number, rows: number, cols: number): Point =>
  [213 + (c - (cols - 1) / 2) * dotPitch(cols), 170 + (r - (rows - 1) / 2) * (rows === 2 ? 128 : 105)];
function dots(i: number, { act, show }: Board, { rows, cols, extend }: ConnectionMaterial['dots']) {
  const column = (c: number) => swipe(dotAt(0, c, rows, cols), dotAt(rows - 1, c, rows, cols));
  const row = (r: number, n = cols) => swipe(dotAt(r, 0, rows, n), dotAt(r, n - 1, rows, n));
  if (i === 0) {
    act(row(0), cols);
    show();
  } else if (i === 1) {
    act(column(0));
    act(row(0));
    show();
  } else if (i < 4) {
    const byCol = i === 2;
    act(byCol ? column(0) : row(0), byCol ? rows : cols);
    act(byCol ? row(0) : column(0), byCol ? cols : rows);
    show(2);
  } else if (i < 6) {
    const byCol = i === 4, times = byCol ? cols : rows;
    for (let n = 0; n < times; n++) act(byCol ? column(n) : row(n));
    show(2);
  } else if (i === 6) {
    act(row(0));
    act(column(0));
    show(4);
  } else {
    for (let j = 0; j < rows; j++) act(row(j, extend), j === 0 ? extend : undefined);
    show(2);
  }
}

export const priceAt = (i: number, n: number): Point => [112 + (i + .5) * 576 / n, 164];
function priceMap(i: number, { act, show }: Board, { quantity }: ConnectionMaterial['priceMap']) {
  const all = swipe(priceAt(0, quantity), priceAt(quantity - 1, quantity));
  if (i === 3) act(tap(...priceAt(0, quantity)));
  else if (i === 5) act(tap(400, 285));
  else {
    act(all, quantity);
    if (!i) act(drag([400, 270], [400, 42]));
  }
  show();
}

export const deskAt = (r: number, c: number, m: ConnectionMaterial['desks']): Point =>
  [234 + (c - (m.cols - 1) / 2) * Math.min(79, 330 / (m.cols - 1)), 170 + (r - (m.rows - 1) / 2) * Math.min(69, 256 / (m.rows - 1))];
function desks(i: number, { act, show }: Board, m: ConnectionMaterial['desks']) {
  const first = deskAt(0, 0, m);
  const row = swipe(first, deskAt(0, m.cols - 1, m)), col = swipe(first, deskAt(m.rows - 1, 0, m));
  if (i === 7) {
    act(col, m.rows);
    act(row, m.cols);
  } else if (i === 2 || i === 3 || i === 6) act(col, m.rows);
  else act(row, m.cols);
  show();
}

export const poles: Point[] = [[400, 42], [528, 170], [400, 298], [272, 170]];
export const tick = (cm: number) => 100 + cm * 150;

export const directions = '北东南西';
export const compassIndex = (start: string, n: number) => (directions.indexOf(start) + n) % 4;

function compass(i: number, { act, show }: Board, m: ConnectionMaterial['compass']) {
  if (i === 0) {
    act(swipe([108, 170], [376, 80]));
    act(swipe([108, 170], [376, 260]));
    show();
  } else if (i === 1) {
    act(swipe(poles[0], poles[2]));
    act(swipe(poles[1], poles[3]));
    show(2);
  } else if (i === 2) {
    for (let n = 1; n <= 4; n++) act(tap(...poles[compassIndex(m.start, n)]));
    show();
  } else if (i === 3) {
    act(drag(poles[0], poles[m.turn === 1 ? 1 : 3]));
    show();
  } else if (i === 4) {
    act(tap(210, 159));
    act(tap(586, 159));
    show();
  } else if (i === 5) {
    act(swipe([tick(0), 105], [tick(m.length), 105]));
    show();
  } else {
    act(swipe([112, 170], [688, 170]), m.steps);
    show();
  }
}

export const places: Point[] = [[185, 234], [386, 234]];
export const north: Point = [709, 83];

function route(i: number, { act, show }: Board, { origin, span: [a, b] }: ConnectionMaterial['route']) {
  if (i === 0) {
    act(tap(...places[origin]));
  } else if (i === 1) {
    act(tap(...north));
    act(swipe([650, 83], [768, 83]));
  } else if (i === 2) {
    act(swipe(places[origin], places[1 - origin]));
  } else if (i === 3) {
    for (const end of [a, b]) act(swipe([tick(end), 88], [tick(end), 210]));
  } else if (i === 4) {
    act(swipe([tick(a), 88], [tick(a + 1), 88]));
    act(swipe([tick(a + 1), 88], [tick(b), 88]), b - a);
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
export function rowEnds(m: Products, r: number) {
  const c = m.columns[r - 1];
  return c === 1 ? [9] : c === 9 ? [1] : m.leftFirst.includes(r) ? [1, 9] : [9, 1];
}
// 大表的局部放大。左上角留给行头和列头，虚线表示略过的行列。
export const patch = (r: number, c: number): Point => [220 + c * 180, 50 + r * 116];
export const windowCell = (r: number, c: number): Point => [502 + c * 130, 107 + r * 123];
const cornerAt = (i: number) => patch(1 + Math.floor(i / 2), 1 + i % 2);
function products(i: number, { act, show }: Board, m: Products) {
  const fixed = m.windows[0][0] === null ? 1 : 0;
  if (i === 0 || i === 10) {
    act(swipe(patch(1, 1), patch(1, 0)));
    act(swipe(patch(1, 1), patch(0, 1)));
    show();
  } else if (i <= 9) {
    const start = m.columns[i - 1];
    for (const end of rowEnds(m, i)) {
      act(swipe([column(start), 193], [column(end), 193]), Math.abs(end - start) + 1);
    }
    show();
  } else if (i === 11) {
    act(swipe(patch(2, 1), patch(2, 2)));
    act(swipe(patch(1, 1), patch(2, 1)));
    show(2);
  } else if (i === 12) {
    act(swipe(patch(1, 1 + fixed), patch(2, 1 + fixed)));
    act(swipe(patch(1, 2 - fixed), patch(2, 2 - fixed)));
    show(2);
  } else if (i === 13) {
    const [across, up, last] = cornerOrder(m.windows[1]), given = cornerAt(last ^ 3);
    act(swipe(given, cornerAt(across)));
    act(swipe(given, cornerAt(up)));
    act(tap(...cornerAt(last)));
    show(2);
  } else if (i === 14) {
    act(swipe(windowCell(0, fixed), windowCell(1, fixed)));
    act(swipe(windowCell(1, fixed), windowCell(1, 1 - fixed)));
    show(2);
  } else {
    act(tap(146, 84));
    act(tap(146, 247));
    show(3);
  }
}

export function connectionLayoutSteps(p: ConnectionData, index: number): LessonLayout {
  const picture = { kind: 'connections', task: p.task, material: p.material, index } as ConnectionPicture;
  const board = layout(picture);
  function act(action: Action, counts?: number) {
    const phase = action.gesture === 'tap' ? 'fact' : action.gesture === 'drag' ? 'move' : counts ? 'count' : 'swipe';
    board.add(phase, action, counts);
  }
  const action = { act, show: board.show };
  switch (p.task) {
    case 'network': network(index, action, p.material); break;
    case 'dots': dots(index, action, p.material); break;
    case 'priceMap': priceMap(index, action, p.material); break;
    case 'desks': desks(index, action, p.material); break;
    case 'compass': compass(index, action, p.material); break;
    case 'route': route(index, action, p.material); break;
    case 'buttons': buttons(index, action); break;
    case 'products': {
      products(index, action, p.material);
      if (index === 13) return { ...board, pictureFor(lines) {
        const demo = lines.at(-1)?.demo;
        const found = productWindows(p.material.windows[1]).find(w => matchesWindow(w, demo));
        return found ? { ...picture, corner: [found.r, found.c] } : picture;
      } };
      break;
    }
  }
  return board;
}

export function connectionReveal(plan: ConnectionPlan, part: PagePart, step: number) {
  const i = plan.starts.indexOf(part.start);
  if (plan.task !== 'products' || step < 1 || !part.cells.length) return [];
  if (i === 15) {
    const { divisions } = plan.material;
    let at = 0;
    return productPairs().flatMap(([a, b]) => {
      const from = at;
      at += a === b ? 1 : 2;
      return divisions.slice(0, step).some(([x, y]) => a === x && b === y) ? part.cells.slice(from, at) : [];
    });
  }
  if (i === 12 && step === 1) return [];
  if (i === 13) {
    const window = plan.material.windows[1], order = cornerOrder(window);
    const blanks = window.flatMap((n, j) => n === null ? [j] : []);
    return part.cells.filter((_, j) => order.indexOf(blanks[j]) < step);
  }
  if (i <= 9 && step === 1) {
    const at = plan.material.columns[i - 1] - 1;
    return rowEnds(plan.material, i)[0] === 1 ? part.cells.slice(0, at) : part.cells.slice(at);
  }
  return part.cells;
}
