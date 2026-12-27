/** 小数的原写法决定等分。厘米尺只画了十厘米，不能把当前窗口看作一整米。 */
import {z} from 'zod';
import {paintDemo,type DecimalPaint} from './book-math-decimal-paint.ts';
import type {MathBlank} from './book-math-lesson.ts';
const view=z.enum(['竖条','双条','厘米尺','圆','百格','整块和百格']);
export const decimalFillShape={kind:z.literal('decimalFill'),view};
export const decimalPaintTool=z.strictObject({kind:z.literal('decimalPaint'),value:z.string().max(4),view})
  .refine(t=>t.view==='竖条'||t.view==='圆'?/^0\.[1-9]$/.test(t.value):t.view==='双条'?/^1\.[1-9]$/.test(t.value):
    t.view==='厘米尺'?/^0\.0[1-9]$/.test(t.value):t.view==='百格'?/^0\.(?!00)\d{2}$/.test(t.value):/^1\.(?!00)\d{2}$/.test(t.value),
    '请核对整数部分、每一格大小与小数位数');
export function decimalPaintProblem(t:DecimalPaint,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {line,total}=paintDemo(t),[b]=blanks;
  if(blanks.length!==1||b.kind!=='decimalFill'||b.view!==t.view||keys[0].join()!==String(total)||demo.join()!==line)
    return '涂色的数值要按每一份与整个图的关系计算';
}
