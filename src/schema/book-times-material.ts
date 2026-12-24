/**
 * 表内乘法的公开材料如何读。制稿、舞台和批改共用这里的算式和表格次序。
 * 连线按同数连加的含义配对，过河按积配对，不能把两种卡片都按得数分组。
 */
import { multiplicationFact } from './book-lesson-story.ts';
import type { TimesMaterial } from './book-times-source.ts';

export type Pair = [number, number];
export const sequence = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
export const sumOf = (a: number, n: number) => Array<string>(n).fill(String(a)).join('+');
export const addition = (a: number, n: number) => sumOf(a, n) + '=' + a * n;
export const productOf = (a: number, n: number) => a + '×' + n + '=' + a * n;
export const stepSum = (a: number, n: number) => (n - 1) * a + '+' + a + '=' + a * n;
export const bySize = ([a, b]: Pair): Pair => a > b ? [a, b] : [b, a];

export function houseTarget({ cards, labels }: TimesMaterial['houses'], index: number) {
  const card = cards[index], terms = card.split('+');
  const pair = /^(?:乘数是(\d)和(\d)|(\d)乘(\d))$/.exec(card);
  const factors = pair ? [pair[1] ?? pair[3], pair[2] ?? pair[4]]
    : terms.length > 1 && terms.every(t => t === terms[0]) ? [terms[0], terms.length] : undefined;
  if (!factors) return labels.length - 1;
  const [a, b] = factors;
  const target = labels.findIndex(s => s === a + '×' + b || s === b + '×' + a);
  return target < 0 ? labels.length - 1 : target;
}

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

export function familyExpressions({ each: a, counts }: TimesMaterial['families']) {
  return [...counts.map(n => a + '×' + (n - 1) + '+' + a),
    ...counts.map(n => a + '×' + (n + 1) + '−' + a), ...counts.map(n => a + '×' + n)];
}

export const printedProduct = (printed: Pair[], row: number, col: number) =>
  printed.some(([r, c]) => r === row && c === col);
export function tableEntries({ printed }: TimesMaterial['table']) {
  // 每行先看规律，随后逐格填写。观察步骤没有答格。
  return sequence(6).flatMap(r =>
    [0, ...sequence(6).filter(c => !printedProduct(printed, r, c))].map(c => [r, c] as Pair));
}

export function primerRows({ factor, factors, counts }: TimesMaterial['twos']) {
  const start = counts.filter(n => n > 1).length;
  return factors.map((n, i) => ({ n, g: start + i, square: n === factor }));
}

export function partCounts({ parts }: TimesMaterial['frogs'], n: number) {
  return parts.map(([, each]) => each * n);
}

export function wordParts({ words }: TimesMaterial['forest'], i: number) {
  return words.slice(0, i + 1).flatMap(([, points]) => points);
}
