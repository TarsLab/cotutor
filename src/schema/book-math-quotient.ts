/** 口算按每份的计数单位分组。估算图的上下两条数轴共用刻度位置，除数保持不变。 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap } from './book-lesson-story.ts';

export type ShareUnits = Extract<MathTool, { kind:'shareUnits' }>;
export type Estimate = Extract<MathTool, { kind:'estimateDivision' }>;
export function unitGroups({ a, b }: ShareUnits) {
  if (a % b) return [];
  return [...String(a / b)].flatMap((digit, i, digits) => {
    if (digit === '0') return [];
    const pos = digits.length - i - 1, amount = Number(digit) * b;
    return [{ pos, unit: ['一','十','百','千'][pos], amount, value: amount * 10 ** pos,
      each: Number(digit), share: Number(digit) * 10 ** pos }];
  });
}
export const groupCenter = (i: number, n: number) => 400 + (i - (n-1)/2) * 340;
export function shareUnitsDrawing(tool: ShareUnits, drawing: ReturnType<typeof layout>) {
  const parts = unitGroups(tool);
  parts.forEach(({ unit },i) => {
    drawing.add('ready', tap(groupCenter(i,parts.length), 41), undefined, '换成几个' + unit + '来数');
    drawing.add('move', drag([170, 166], [570, 166]), undefined, '把' + unit + '平均分');
  });
  if (parts.length > 1) drawing.add('group', swipe([178, 298], [621, 298]), undefined, '合起来看每份的数');
}

export function estimateBounds({ a, b, step }: Estimate) {
  const low = Math.floor(a / (step * b)) * step, high = low + step;
  const from = low * b, to = high * b;
  return { low, high, from, to, portion: (a - from) / (to - from) };
}
export function estimateDrawing(tool: Estimate, drawing: ReturnType<typeof layout>) {
  drawing.add('ready', tap(118, 133), undefined, '把被除数看小，仍除以' + tool.b);
  drawing.add('ready', tap(682, 133), undefined, '把被除数看大，仍除以' + tool.b);
  drawing.add('group', swipe([118, 239], [682, 239]), undefined, '对应着看商在哪两个数之间');
}
