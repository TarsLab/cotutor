/** 数学教具和舞台共用手势坐标和板书算式。图上印的口诀与旧包读数都按教材用字。 */
export type Point = [number, number];
export type Action = { gesture: 'tap'; from: Point } | { gesture: 'swipe' | 'drag'; from: Point; to: Point };

export const tap = (x: number, y: number): Action => ({ gesture: 'tap', from: [x, y] });
export const swipe = (from: Point, to: Point): Action => ({ gesture: 'swipe', from, to });
export const drag = (from: Point, to: Point): Action => ({ gesture: 'drag', from, to });
const digits = '零一二三四五六七八九';
export function num(n: number) {
  if (n < 10) return digits[n];
  return (n < 20 ? '' : digits[Math.floor(n / 10)]) + '十' + (n % 10 ? digits[n % 10] : '');
}
export const count = (n: number) => n === 2 ? '两' : num(n);
// 口诀按教材读「二五一十」，单独读得数仍是「十」。
export function multiplicationFact(a: number, b: number) {
  const value = a * b;
  const ending = value === 10 ? '一十' : value < 10 ? '得' + num(value) : num(value);
  return num(Math.min(a, b)) + num(Math.max(a, b)) + ending;
}
export const product = (a: number, b: number) => a + ' × ' + b + ' = ' + a * b;

export const quotient = (total: number, each: number) => total + ' ÷ ' + each + ' = ' + total / each;

// 补前半句或后半句的留空都只认整条口诀，点阵与批改共用同一个乘数。
export function recallTerm(k: number, gap: string) {
  for (let n = 1; n <= k; n++) {
    const fact = multiplicationFact(n, k);
    if (gap === fact.slice(0, 2) + '_') return { n, answer: fact.slice(2) };
    if (gap === '_' + fact.slice(1)) return { n, answer: fact[0] };
  }
}
