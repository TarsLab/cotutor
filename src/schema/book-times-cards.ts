/**
 * 乘数卡、运算顺序和两张表的跟学。每次翻开的是本问的一格，
 * 找行头和列头的动作不会把相邻小问的积一起填出来。
 */
import { swipe, tap, drag, type Point } from './book-lesson-story.ts';
import { layout } from './book-lesson-layout.ts';
import { chainExpressions, mixedExpressions, rhymeRows, signRows } from './book-times-material.ts';
import { operatorFor } from './book-sharing-material.ts';
import { termAt } from './book-sharing-cards.ts';
import { range } from './book-times-groups.ts';

type Tags = { display: 'tags'; labels: string[]; notes: string[]; order: number[] };
type Chain = { display: 'chain'; a: number; b: number; sign: string; c: number; result: number };
export type Table = { display: 'table'; row: number; col: number; rhyme: boolean; overview: boolean };
export type TimesCard = Tags | Table | Chain
  | { display: 'operator'; line: string[] }
  | { display: 'swap'; a: number; b: number };

export function tagAt(n: number, i: number): Point {
  return [400 + (i - (n - 1) / 2) * Math.min(300, 750 / n), 126];
}
export function tags(labels: string[], notes: string[], demo = 1, order = range(labels.length)) {
  const plan = layout({ kind: 'timesLesson', display: 'tags', labels, notes, order });
  const pos = (i: number) => tagAt(labels.length, i);
  const from = pos(order[0]);
  plan.add('ready', order.length === 1 ? tap(...from) : swipe(from, pos(order.at(-1)!)));
  plan.show(demo);
  return plan;
}

export function reverseFact(i: number) {
  const [a, b] = [[2, 3], [4, 5], [1, 2]][i];
  const plan = layout({ kind: 'timesLesson', display: 'swap', a, b });
  plan.add('ready', tap(...termAt(4)));
  plan.add('move', drag([160, 240], [400, 240]));
  plan.show(2);
  return plan;
}

export const signs = ['+', '−', '×'];
export const signAt = (i: number): Point => [220 + i * 180, 255];
export function chooseSign(i: number) {
  const row = signRows[i], [a, b, r] = row;
  const op = operatorFor(row), line = [String(a), op, String(b), '=', String(r)];
  const plan = layout({ kind: 'timesLesson', display: 'operator', line });
  plan.add('ready', tap(...termAt(4)));
  plan.add('move', drag(signAt(signs.indexOf(op)), termAt(1)));
  plan.show();
  return plan;
}

export function chain(task: 'chains' | 'mixed', i: number) {
  const expr = (task === 'chains' ? chainExpressions : mixedExpressions)[i];
  const [a, b, c] = expr.split(/[×+−]/).map(Number);
  const sign = expr.includes('+') ? '+' : '−', result = a * b + (sign === '+' ? c : -c);
  const plan = layout({ kind: 'timesLesson', display: 'chain', a, b, sign, c, result });
  plan.add('fact', swipe([134, 86], [390, 86]));
  plan.add('count', swipe([252, 240], [552, 240]));
  plan.show();
  return plan;
}

export const cellAt = (row: number, col: number): Point => [100 + 100 * col, 32 + 46 * row];
export const rhymeAt = (row: number, col: number): Point => [95 + (col - 1) * 122, 42 + (row - 1) * 51];

// 乘法表每行有一个观察入口，左上 1、2、2 已经印好，不占填空入口。
export const printedProduct = (row: number, col: number) => row * col <= 2;
const tableEntries = range(6).flatMap(i =>
  [0, ...range(6).map(j => j + 1).filter(col => !printedProduct(i + 1, col))].map(col => [i + 1, col]));
export function tableSteps(i: number) {
  const [row, col] = i === 0 ? [1, 2] : tableEntries[i - 1];
  const plan = layout({ kind: 'timesLesson', display: 'table', row, col, rhyme: false, overview: !col });
  if (!col) {
    plan.add('swipe', swipe(cellAt(row, 0), cellAt(row, 6)));
  } else {
    const point = cellAt(row, col), top = cellAt(0, col), left = cellAt(row, 0);
    plan.add('swipe', i ? swipe(left, point) : swipe(point, left));
    plan.add('ready', row === 1 ? tap(...top) : swipe(top, point));
  }
  plan.show();
  return plan;
}

const rhymes = rhymeRows.flatMap((row, i) => row.map((_, j) => [i + 1, j + 1]));
export function rhymeSteps(i: number) {
  // 整理规律只读第三行原书已印的开头，避免替孩子补出另一张卡片。
  const third = rhymeRows[2].map(s => s.replace('_', ''));
  if (i === 24) return tags(third.slice(1), ['两个数不同', '两个数相同'], 2);
  if (i === 25) return tags(['算式卡', '口诀卡'], ['6 行，每行 6 张', '每行多 1 张'], 2);
  const overview = !i || i === 22;
  const [row, col] = overview ? i ? [6, 0] : [3, 3] : i === 23 ? [6, 4] : rhymes[i - 1];
  const plan = layout({ kind: 'timesLesson', display: 'table', row, col, rhyme: true, overview });
  if (overview) {
    const down = i === 22;
    plan.add('swipe', swipe(rhymeAt(down ? 1 : row, 1), rhymeAt(row, down ? 1 : col)), down ? row : third.length);
  } else {
    plan.add('fact', tap(...rhymeAt(row, col)));
  }
  plan.show();
  return plan;
}
