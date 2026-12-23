/**
 * 混合口算按运算符选择方法。读除法先找到缺的乘数，跨十先停在整十数，
 * 同一张板书上保留中间一步，供孩子上翻时核对。
 */
import { parseArithmetic } from './book-arithmetic.ts';
import { multiplicationFact, num, story, swipe, tap } from './book-lesson-story.ts';

export type ArithmeticPicture = {
  kind: 'arithmetic'; a: number; b: number; sign: string; result: number;
  clue: string; complete: string;
};

export function arithmeticSteps(expression: string, index: number) {
  const parsed = parseArithmetic(expression);
  if (!parsed) return [];
  const { a, op, b, result } = parsed;
  const sign = op === '-' ? '−' : op;
  const name = op === '÷' ? '除以' : op === '×' ? '乘' : op === '-' ? '减' : '加';
  let clue: string, complete: string, hint: string, speech: string;
  if (op === '÷' || op === '×') {
    const x = op === '÷' ? result : a;
    clue = op === '÷' ? b + ' × □ = ' + a : a + ' × ' + b + ' = □';
    complete = multiplicationFact(x, b);
    hint = op === '÷' ? '看除数，找另一个乘数' : '看两个乘数，想口诀';
    speech = op === '÷' ? '想，' + num(b) + '乘几得' + num(a) + '。' : '把这两个乘数放在一起，想一句口诀。';
  } else {
    const direction = op === '+' ? 1 : -1;
    const distance = op === '+' ? 10 - a % 10 : a % 10;
    const first = b % 10 === 0 || !distance ? b : Math.min(distance, b);
    const mid = a + direction * first;
    const rest = b - first;
    const tens = b % 10 === 0;
    hint = tens ? '整十数看十位，个位不变' : rest ? '先算到 ' + mid + '，再' + name + '剩下的' : '看个位，算到哪儿';
    speech = tens ? name + num(b / 10) + '个十，个位不变。'
      : rest ? '把' + num(b) + '分成' + num(first) + '和' + num(rest) + '，先' + name + num(first) + '到' + num(mid) + '。'
      : '从' + num(a) + '出发，' + name + num(b) + '。';
    clue = rest ? a + ' ' + sign + ' ' + first + ' = ' + mid + '，' + mid + ' ' + sign + ' ' + rest + ' = □'
      : tens ? Math.floor(a / 10) + ' 个十 ' + sign + ' ' + b / 10 + ' 个十' : a + ' ' + sign + ' ' + b + ' = □';
    complete = rest ? mid + ' ' + sign + ' ' + rest + ' = ' + result : tens ? Math.floor(result / 10) + ' 个十和 ' + result % 10 + ' 个一' : clue.replace('□', String(result));
  }
  const { frames, add, show } = story('第 ' + (index + 1) + ' 小题', { kind: 'arithmetic', a, b, sign, result, clue, complete });
  add('ready', '先看运算符号', num(a) + name + num(b) + '。先看清中间的符号。', tap(310, 88));
  add('count', hint, speech, swipe([208, 259], [592, 259]));
  show(complete, (op === '×' || op === '÷' ? complete + '。' : '') + num(a) + name + num(b) + '等于' + num(result) + '。',
    a + ' ' + sign + ' ' + b + ' = ' + result);
  return frames;
}
