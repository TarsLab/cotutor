/**
 * 表内乘法的公开材料如何读。制稿、舞台和批改共用这里的算式和表格次序。
 * 连线按同数连加的含义配对，过河按积配对，不能把两种卡片都按得数分组。
 */
import { multiplicationFact } from './book-lesson-story.ts';

export type Pair = [number, number];
export const bySize = ([a, b]: Pair): Pair => a > b ? [a, b] : [b, a];

function stoneValue(card: string) {
  const pair = /^(?:([1-9])×([1-9])|([1-9])个([1-9])相加)$/.exec(card);
  if (pair) return Number(pair[1] ?? pair[3]) * Number(pair[2] ?? pair[4]);
  const digits = '零一二三四五六七八九';
  const a = digits.indexOf(card[0]), b = digits.indexOf(card[1]);
  if (a > 0 && b > 0 && multiplicationFact(a, b) === card) return a * b;
}

export function riverRoutes({ stones, totals }: { stones: string[]; totals: number[] }): number[][] {
  const values = stones.map(stoneValue);
  return totals.map(n => values.flatMap((value, i) => value === n ? [i] : []));
}

// 混合算式允许键盘减号和排版减号。卡片展示、制稿校对和交卷计算共用同一拆法。
export function timesExpression(expr: string) {
  const [a, b, c = 0] = expr.split(/[×+−-]/).map(Number);
  const sign = expr.includes('+') ? '+' : '−';
  return { a, b, c, sign, result: a * b + (sign === '+' ? c : -c) };
}

export const printedProduct = (printed: Pair[], row: number, col: number) =>
  printed.some(([r, c]) => r === row && c === col);
