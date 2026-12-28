/** 按原式核对各步得数。配对后按书上的顺序填写两个乘数与积。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {decimalRoute} from './book-math-decimal-route.ts';
import {decimalTrace,mixWork,type DecimalMix} from './book-math-decimal-mix.ts';
export const decimalMixTool=z.strictObject({kind:z.literal('decimalMix'),final:z.literal(true).optional(),
  route:z.enum(['顺序','分配','提取','配对','拆乘']).optional(),pivot:z.int().min(1).max(10000).optional(),
  expression:z.string().max(35)}).refine(t=>t.route?!!decimalRoute(t):!t.pivot&&!!decimalTrace(t.expression),
    '请核对小数各步运算、改写方式和计算范围，中间不取近似值');
export function decimalMixProblem(t:DecimalMix,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=mixWork(t)!;
  const select=!t.final&&w.choices.length>1;
  const values=t.final?[w.result]:w.values;
  const [first]=blanks;
  if(demo.join()!==w.demo.join()||blanks.length!==values.length+Number(select)||
    (select&&(first.kind!=='choice'||first.many||first.choices.join()!==w.choices.join()||keys[0].join()!==w.rows[0].formula)))
    return '请核对脱式计算的起点与结果';
  if(values.some((v,i)=>{
    const index=i+Number(select),b=blanks[index];
    return b.kind!=='decimalKeys'||b.mode!=='等值'||keys[index].join()!==v;
  }))return '请依次填写每一步新算出的数';
}
