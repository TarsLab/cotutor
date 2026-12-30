/**
 * 复习练习共用的原题和作答位置，供讲稿校验、跟学、答卷和家庭服务使用。
 * 多个单元的连线共用端点编号，能有多条线连到同一句，也能有多余选项。屏幕坐标不进答卷。
 */
import { parseArithmetic } from './book-arithmetic.ts';

export const practiceTasks = ['factsLife', 'classify', 'sachets', 'matchFacts',
  'symbols', 'mixed', 'compareLengths', 'measure', 'lengthUnits', 'homes', 'cars', 'poultry'] as const;
export type PracticeTask = typeof practiceTasks[number];

// 等号已印好时补运算符，否则比较两边。制稿、手势和交卷共用唯一解。
export function practiceSymbol([left, right]: [string, string]) {
  if (right.includes('=')) {
    if (!/^[1-9]\d?$/.test(left) || !/^[1-9]=[1-9]\d?$/.test(right)) return;
    const [operand, answer] = right.split('=');
    const ops = (['×', '÷'] as const).filter(op => parseArithmetic(left + op + operand)?.result === Number(answer));
    if (ops.length === 1) return ops[0];
  } else {
    const parsed = parseArithmetic(left);
    if (!parsed || !['×', '÷'].includes(parsed.op) || !/^\d{1,2}$/.test(right)) return;
    return parsed.result === Number(right) ? '=' : parsed.result > Number(right) ? '>' : '<';
  }
}
export function decodeMatch(ink: [number, number][][] | undefined, choices: number): number {
  if (ink?.length !== 1 || ink[0].length !== 1 || ink[0][0][0] !== 998) return -1;
  const index = ink[0][0][1];
  return Number.isInteger(index) && index >= 0 && index < choices ? index : -1;
}
