/**
 * 乘数卡、运算顺序和两张表的跟学。每次翻开的是本问的一格，
 * 找行头和列头的动作不会把相邻小问的积一起填出来。
 */
import { multiplicationFact, swipe, tap, drag, type Point } from './book-lesson-story.ts';
import { layout } from './book-lesson-layout.ts';
import type { TimesMaterial } from './book-times-source.ts';
import { tableEntries, timesExpression, type Pair } from './book-times-material.ts';
import { operatorFor } from './book-sharing-material.ts';
import { termAt } from './book-sharing-cards.ts';
import { range } from './book-times-groups.ts';

type Tags = { display: 'tags'; labels: string[]; notes: string[]; order: number[] };
type Chain = { display: 'chain'; a: number; b: number; sign: string; c: number; result: number };
export type Table = { display: 'table'; row: number; col: number; overview: boolean; printed: Pair[]; masks?: string[][] };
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

export function reverseFact([a, b]: Pair) {
  const plan = layout({ kind: 'timesLesson', display: 'swap', a, b });
  plan.add('ready', tap(...termAt(4)));
  plan.add('move', drag([160, 240], [400, 240]));
  plan.show(2);
  return plan;
}

export const signs = ['+', '−', '×'];
export const signAt = (i: number): Point => [220 + i * 180, 255];
export function chooseSign(row: [number, number, number]) {
  const [a, b, r] = row;
  const op = operatorFor(row), line = [String(a), op, String(b), '=', String(r)];
  const plan = layout({ kind: 'timesLesson', display: 'operator', line });
  plan.add('ready', tap(...termAt(4)));
  plan.add('move', drag(signAt(signs.indexOf(op)), termAt(1)));
  plan.show();
  return plan;
}

export function chain(expr: string) {
  const plan = layout({ kind: 'timesLesson', display: 'chain', ...timesExpression(expr) });
  plan.add('fact', swipe([134, 86], [390, 86]));
  plan.add('count', swipe([252, 240], [552, 240]));
  plan.show();
  return plan;
}

export const cellAt = (row: number, col: number): Point => [100 + 100 * col, 32 + 46 * row];
export const rhymeAt = (row: number, col: number): Point => [95 + (col - 1) * 122, 42 + (row - 1) * 51];

export function tableSteps(m: TimesMaterial['table'], i: number) {
  const [row, col] = i === 0 ? m.example : tableEntries(m)[i - 1];
  const plan = layout({ kind: 'timesLesson', display: 'table', row, col, printed: m.printed, overview: !col });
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

export function rhymeSteps({ masks, example }: TimesMaterial['rhymes'], i: number) {
  const rhymes = masks.flatMap((row, r) => row.map((_, j) => [r + 1, j + 1]));
  if (i === 24) return tags([example - 1, example].map(n => multiplicationFact(n, example).slice(0, 2)), ['两个数不同', '两个数相同'], 2);
  if (i === 25) return tags(['算式卡', '口诀卡'], [masks.length + ' 行，每行 ' + masks.length + ' 张', '每行多 1 张'], 2);
  const overview = !i || i === 22;
  const [row, col] = overview ? i ? [masks.length, 0] : [example, example] : i === 23 ? rhymes[18] : rhymes[i - 1];
  const plan = layout({ kind: 'timesLesson', display: 'table', row, col, printed: [], masks, overview });
  if (overview) {
    const down = i === 22;
    plan.add('swipe', swipe(rhymeAt(down ? 1 : row, 1), rhymeAt(row, down ? 1 : col)), row);
  } else {
    plan.add('fact', tap(...rhymeAt(row, col)));
  }
  plan.show();
  return plan;
}
