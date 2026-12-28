/** 一份量和几倍的线段都从同一个零点起。题设的小数按原位数算，缩放只影响显示长度。 */
import type { MathTool } from './book-math-lesson.ts';
import { tap, swipe } from './book-lesson-story.ts';
import type { layout } from './book-lesson-layout.ts';
import { exactStep } from './book-math-decimal-expression.ts';

export type RateStrip = Extract<MathTool, { kind:'rateStrip' }>;
export const rateTicks = (t:RateStrip) => Math.round(Number(t.factor)*10);
export const rateExtent = (t:RateStrip) => Math.max(15, Math.ceil(rateTicks(t)/10)*10);
export function rateWork(t:RateStrip) {
  const n=rateTicks(t), sign=n===10?'＝':n<10?'＜':'＞';
  const value=exactStep(t.base,'×',t.factor)!;
  const line=t.base+'×'+t.factor;
  return {sign, value, demo:[t.mode==='比较'?line+sign+t.base:line+'＝'+value]};
}
export function rateStripDrawing(t:RateStrip,plan:ReturnType<typeof layout>) {
  plan.add('ready',tap(200,86),undefined,'找准一份量，看看分成了几个小格');
  plan.add('move',swipe([85,187],[85+630*rateTicks(t)/rateExtent(t),187]),undefined,'从同一个起点，量出题中这段长度');
  plan.add('group',tap(85+6300/rateExtent(t),144),undefined,'和一份的终点比一比');
}
