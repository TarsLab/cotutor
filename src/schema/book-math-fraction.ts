/** 教具和服务共用的份数与原笔。一个落点标记一份，纵坐标区分颜色，判读时不要求照着示范的位置涂。 */
import type { MathTool, MathBlank } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe, tap } from './book-lesson-story.ts';

export type FractionTool = Extract<MathTool, { kind: 'fraction' }>;
export type Shade = Extract<MathBlank, { kind: 'shade' }>;
type Ask = NonNullable<FractionTool['asks']>[number];
type Ink = [number, number][][];
export const fractionSign = (n: number) => n > 0 ? '＞' : n < 0 ? '＜' : '＝';

export function fractionValue(t: FractionTool, ask: Ask): string | undefined {
  const { top: a, bottom: n, other: b, divisor: d, mode, total } = t;
  const value = (num: number) => num + '/' + n;
  const amount = total && total / n * a;
  const result = mode === 'add' ? a + b! : mode === 'subtract' ? a - b! : a;
  switch (ask) {
    case 'top': return String(a);
    case 'resultTop': return String(result);
    case 'bottom': return String(n);
    case 'other': return b ? String(b) : undefined;
    case 'divisor': return d ? String(d) : undefined;
    case 'per': return total ? String(total / n) : undefined;
    case 'total': return total ? String(total) : undefined;
    case 'count': return amount ? String(amount) : undefined;
    case 'rest': return value(n - a);
    case 'remain': return total ? String(total - amount!) : undefined;
    case 'sign': return d ? fractionSign(a * d - n * b!) : undefined;
    case 'left': return a === n && mode === 'subtract' ? '1' : value(a);
    case 'right': return b ? b + '/' + (d ?? n) : undefined;
    case 'value': return value(a);
    case 'result': return result === n ? '1' : result === 0 ? '0' : value(result);
    case 'shade': return String(amount ?? a);
    case 'second': return d ? String(b) : undefined;
    case 'pair': return amount ? amount + ',' + (total! - amount) : undefined;
  }
}

export function fractionDemo(t: FractionTool) {
  const { mode, unit = '' } = t, left = fractionValue(t, 'left')!, right = fractionValue(t, 'right')!;
  if (mode === 'read') return left;
  if (mode === 'of') return t.total + unit + '的' + left + '是' + fractionValue(t, 'count') + unit;
  if (mode === 'compare') return left + fractionValue(t, 'sign') + right;
  return left + (mode === 'add' ? '+' : '−') + right + '=' + fractionValue(t, 'result');
}

export function fractionDrawing(t: FractionTool, plan: ReturnType<typeof layout>) {
  if (t.mode === 'compare') {
    plan.add('group', swipe([78, 85], [624, 85]), undefined, '先看第一条的等份');
    plan.add('group', swipe([78, 252], [624, 252]), undefined, '把同样大的整体对齐');
    plan.add('ready', tap(695, 166), undefined, '比较两边取出的量');
    return;
  }
  plan.add('group', swipe([62, 153], [480, 153]), undefined, '把整体平均分开');
  if (t.mode === 'of') plan.add('ready', tap(636, 97), undefined, '用总数除以份数，求出每份数');
  const pick = t.mode === 'of' ? 55 + 428 * (t.top - .5) / t.bottom : 278;
  plan.add('ready', tap(pick, 153), undefined, '数出要取的几份');
  if (t.mode === 'add' || t.mode === 'subtract') {
    const plus = t.mode === 'add';
    plan.add('move', swipe(plus ? [551, 230] : [374, 230], plus ? [374, 230] : [551, 230]),
      undefined, plus ? '把同样大小的份合在一起' : '从已有的份数里拿走几份');
  }
}

export function shadeMarks(blank: Shade, strokes: Ink) {
  const marked = new Map<number, number>();
  for (const s of strokes) {
    if (s.length !== 1) return;
    const [x, y] = s[0], pos = x - 1;
    if (!Number.isInteger(pos) || pos < 0 || pos >= blank.count || marked.has(pos) || blank.fixed?.includes(pos) ||
        y !== 1 && !(y === 2 && blank.colors === 2)) return;
    marked.set(pos, y);
  }
  return marked;
}

export function shadeCount(blank: Shade, strokes: Ink) {
  const marked = shadeMarks(blank, strokes);
  if (!marked?.size) return;
  const blue = [...marked.values()].filter(v => v === 2).length;
  return blank.colors === 2 ? (marked.size - blue) + ',' + blue : String(marked.size);
}

export function shadeStroke(marked: Map<number, number>): Ink {
  return [...marked].sort(([a], [b]) => a - b).map(([pos, color]) => [[pos + 1, color]]);
}
