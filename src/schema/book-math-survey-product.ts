/**
 * 自报的单价、单程和自选的乘数要按整组验算。跟学用一组举例，给老师看时用孩子填写的数重算；
 * 同一乘数换一种写法仍是同一个数，改动其中一格后需再看整组。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { tap, swipe } from './book-lesson-story.ts';
import { decimalCanonical, decimalKeyLimit, decimalKeyValue } from './book-math-decimal-keys.ts';
import { multiplyDecimals, writeUnits } from './book-math-decimal-product.ts';

export type SurveyProduct = Extract<MathTool, { kind: 'surveyProduct' }>;
export const times = (a: string, b: string) => multiplyDecimals(a, b).result;

export function surveySample(t: SurveyProduct) {
  if (t.mode === '配数') {
    const [a,b] = t.factors!, target = writeUnits(BigInt(a * b), t.places!);
    const values = [writeUnits(BigInt(a), t.places!), String(b), String(a), writeUnits(BigInt(b),t.places!)];
    return { values, demo:['举例，' + values[0] + '×' + b + '＝' + target, a + '×' + values[3] + '＝' + target] };
  }
  if (t.mode === '路程') {
    const single = '1.2', day = times(single, '4'), week = times(day, '5');
    return { values:[single,day,week], demo:['举例，单程' + single + '千米',single + '×4＝' + day + '（千米）', day + '×5＝' + week + '（千米）'] };
  }
  const price = {苹果:'6.5',香蕉:'4.8',橘子:'5.2',葡萄:'9.5'}[t.item!];
  const sum = times(price, t.weight!);
  return { values:[price,sum], demo:['举例，' + t.item + '每千克' + price + '元', price + '×' + t.weight + '＝' + sum + '（元）'] };
}
export function surveyMismatch(t: SurveyProduct, row: string[]) {
  const ok = (v: string) => decimalKeyValue('等值', v);
  const x = row.map(decimalCanonical);
  if (t.mode === '配数') {
    if (row.length !== 4) return;
    const [a,b] = t.factors!, target = decimalCanonical(writeUnits(BigInt(a*b), t.places!));
    const missed = [0,2].flatMap(i => ok(row[i]) && ok(row[i+1]) && times(x[i],x[i+1]) === target ? [] : [i,i+1]);
    if (!missed.length && x[0] === x[2] && x[1] === x[3]) return [2,3];
    return missed;
  }
  if (row.length !== (t.mode === '路程' ? 3 : 2)) return;
  if (!ok(row[0]) || x[0] === '0') return [0];
  const next = times(x[0], t.weight ?? '4');
  const expected = t.mode === '路程' ? [x[0],next,times(next,'5')] : [x[0],next];
  if (expected.some(v => v.length > decimalKeyLimit)) return [0];
  return expected.flatMap((v,i) => ok(row[i]) && v === x[i] ? [] : [i]);
}
export function surveyProductDrawing(t: SurveyProduct, plan: ReturnType<typeof layout>) {
  plan.add('ready',tap(396,46),undefined,t.mode === '配数' ? '先看积的小数点移动了几位' : '先在自己的调查里找出第一个数');
  plan.add('move',swipe([143,150],[637,150]),undefined,t.mode === '配数' ? '第一种，把变化放在一个乘数上' : '用自己记录的数乘相应的数量');
  plan.add('result',tap(406,267),undefined,t.mode === '配数' ? '再换一对乘数，比较两个积' : '用单位检查这一步算出的是什么量');
}
