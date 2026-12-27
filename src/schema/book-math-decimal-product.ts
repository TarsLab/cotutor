/**
 * 小数乘法的竖式和点位。编稿、跟学、独立答卷共用同一列序。
 * 整数积单独保存，先点小数点再化简，才能看出积末尾本来有几个零。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe, tap } from './book-lesson-story.ts';
import { decimalCanonical } from './book-math-decimal-keys.ts';
import { approxWork } from './book-math-decimal-approx.ts';

export type DecimalProduct = Extract<MathTool, { kind: 'decimalProduct' }>;
export function decimalUnitsOf(s: string) {
  return { n: BigInt(s.replace('.', '')), places: s.split('.')[1]?.length ?? 0 };
}
export function writeUnits(n: bigint, places: number) {
  const s = String(n).padStart(places + 1, '0');
  return places ? s.slice(0, -places) + '.' + s.slice(-places) : s;
}

export function multiplyDecimals(a: string, b: string) {
  const x = decimalUnitsOf(a), y = decimalUnitsOf(b), places = x.places + y.places;
  const integer = x.n * y.n, fixed = writeUnits(integer, places);
  return { x, y, places, integer: String(integer), fixed, result: decimalCanonical(fixed) };
}

// 每一行都保存完整的值。示范写第二行时还原十位、百位应有的缩进。
export function partialProducts(a: bigint, b: bigint) {
  return [...String(b)].reverse().map((v, i) => {
    const digit = BigInt(v) * 10n ** BigInt(i);
    return { digit: String(digit), value: String(a * digit), shift: i };
  }).filter(p => p.digit !== '0');
}
export function decimalWork(t: DecimalProduct) {
  const { a, b, mode } = t;
  const m = multiplyDecimals(a, b);
  const partials = partialProducts(m.x.n, m.y.n);
  const factors = [m.x.places, m.y.places, m.places].map(p => String(10 ** p));
  const options = Array.from({ length: m.integer.length - 1 }, (_, i) => m.integer.slice(0, i + 1) + '.' + m.integer.slice(i + 1));
  const rounded = t.precision === undefined ? undefined :
    approxWork({ kind: 'decimalApprox', value: m.result, places: t.precision }).result;
  const formula = (x: string, y: string) => x + '×' + y + '＝' + m.result;
  const demo = [mode === '点位' ? a + '×' + b + '＝' + m.fixed : formula(a, b)];
  if (rounded !== undefined) demo.push(m.result + '≈' + rounded);
  if (mode === '验算') demo.push(formula(b, a));
  const judgment = decimalCanonical(t.printed ?? '') === m.result ? '位置合适' : '需要移动';
  const fields: { label: string; value: string; type: '数'|'写法'|'数字'|'选择'; choices?: string[] }[] = [];
  if (mode === '点位') fields.push({ label: '点上小数点', type: '选择', value: m.fixed, choices: options });
  else if (mode !== '讲解') {
    if (mode === '辨析') fields.push({ label: '印出的小数点', type: '选择', value: judgment, choices: ['位置合适','需要移动'] });
    if (mode === '变倍') factors.forEach((value, i) =>
      fields.push({ type: '数字', label: ['第一个乘数乘','第二个乘数乘','整数积除以'][i], value }));
    if (t.work) partials.forEach(p => fields.push({ type: '写法', label: m.x.n + '×' + p.digit, value: p.value }));
    if (t.count) fields.push({ type: '数字', label: '点出几位小数', value: String(m.places) });
    fields.push({ type: '数', label: t.repeat ? '竖式的积' : '积', value: m.result });
    if (t.repeat) fields.push({ type: '数', label: '横式的积', value: m.result });
    if (rounded !== undefined) fields.push({ type: '写法', label: '近似数', value: rounded });
    if (mode === '验算') fields.push({ type: '数', label: '交换乘数验算', value: m.result });
  }
  return { ...m, factors, partials, fields, demo, rounded, judgment };
}

export function decimalProductDrawing(t: DecimalProduct, plan: ReturnType<typeof layout>) {
  const w = decimalWork(t);
  plan.add('ready', tap(219, 98), undefined, '留意两个乘数的小数位数');
  plan.add('move', swipe([302, 94], [557, 94]), undefined, '先转成整数乘法，记住乘数变化的倍数');
  if (t.mode !== '点位') {
    if (w.partials.length > 1) for (const p of w.partials)
      plan.add('group', tap(747 - p.shift * 35, 101), undefined, '按数位乘，找到这一行部分积应该放的位置');
    plan.add('result', tap(592, 262), undefined, '按整数乘法算出积');
  }
  plan.add('move', swipe([659, 250], [185, 250]), undefined, '从右边数位数，不够先用零补足');
  if (w.rounded !== undefined) plan.add('result', tap(570, 247), undefined, '按要求取近似数');
  if (t.mode === '验算') plan.add('result', tap(590, 163), undefined, '交换两个乘数，再乘一遍');
}
