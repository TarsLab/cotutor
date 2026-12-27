/** 小数加减混合按原式推导过程格和得数格，过程格只对应每一步新算出的数。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {decimalTrace,type DecimalMix} from './book-math-decimal-mix.ts';
export const decimalMixTool=z.strictObject({kind:z.literal('decimalMix'),final:z.literal(true).optional(),
  expression:z.string().refine(s=>!!decimalTrace(s),'请给三至五项的小数加减式，最多一组小括号，各步得数不为负')});
export function decimalMixProblem(t:DecimalMix,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=decimalTrace(t.expression)!;
  const select=!t.final&&w.choices.length>1;
  const values=t.final?[w.result]:w.rows.map(r=>r.value);
  const [first]=blanks;
  if(demo.join()!==w.demo.join()||blanks.length!==values.length+Number(select)||
    (select&&(first.kind!=='choice'||first.many||first.choices.join()!==w.choices.join()||keys[0].join()!==w.rows[0].formula)))
    return '请核对脱式计算的起点与结果';
  if(values.some((v,i)=>{
    const index=i+Number(select),b=blanks[index];
    return b.kind!=='decimalKeys'||b.mode!=='等值'||keys[index].join()!==v;
  }))return '请依次填写每一步新算出的数';
}
