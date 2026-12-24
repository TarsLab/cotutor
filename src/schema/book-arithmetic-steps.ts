/**
 * 混合口算按运算符选择方法。读除法先找到缺的乘数，跨十先停在整十数，
 * 同一张板书上保留中间一步，供孩子上翻时核对。
 */
import { layout } from './book-lesson-layout.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { multiplicationFact, swipe, tap } from './book-lesson-story.ts';

export type ArithmeticPicture = {
  kind: 'arithmetic'; a: number; b: number; sign: string; result: number;
  clue: string; complete: string;
};

export function arithmeticLayoutSteps(expression: string) {
  const parsed = parseArithmetic(expression);
  if (!parsed) return;
  const { a, op, b, result } = parsed;
  const sign = op === '-' ? '−' : op;
  let clue: string, complete: string;
  if (op === '÷' || op === '×') {
    const x = op === '÷' ? result : a;
    clue = op === '÷' ? b + ' × □ = ' + a : a + ' × ' + b + ' = □';
    complete = multiplicationFact(x, b);
  } else {
    const direction = op === '+' ? 1 : -1;
    const distance = op === '+' ? 10 - a % 10 : a % 10;
    const first = b % 10 === 0 || !distance ? b : Math.min(distance, b);
    const mid = a + direction * first;
    const rest = b - first;
    const tens = b % 10 === 0;
    clue = rest ? a + ' ' + sign + ' ' + first + ' = ' + mid + '，' + mid + ' ' + sign + ' ' + rest + ' = □'
      : tens ? Math.floor(a / 10) + ' 个十 ' + sign + ' ' + b / 10 + ' 个十' : a + ' ' + sign + ' ' + b + ' = □';
    complete = rest ? mid + ' ' + sign + ' ' + rest + ' = ' + result : tens ? Math.floor(result / 10) + ' 个十和 ' + result % 10 + ' 个一' : clue.replace('□', String(result));
  }
  const plan = layout({ kind: 'arithmetic', a, b, sign, result, clue, complete });
  plan.add('ready', tap(310, 88));
  plan.add('count', swipe([208, 259], [592, 259]));
  plan.show();
  return plan;
}
