/** 竖式数据仅接收题设。按移位、展开、保留精度和验算要求分别复算，不向答卷传商或余数。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {divisionWork,type DecimalDivide} from './book-math-decimal-divide.ts';

const operand=z.string().regex(/^(?:0|[1-9]\d{0,4})(?:\.\d{1,4})?$/).max(8);
const form=z.strictObject({
  kind:z.literal('decimalDivide'),a:operand,b:operand,
  mode:z.enum(['算商','转化','移位','验算','辨析','循环','展开','取值','讲解']),
  printed:operand.optional(),givenDivisor:z.literal(true).optional(),
  precision:z.union([z.literal(1),z.literal(2),z.literal(3),z.literal('一二三位')]).optional(),
});
export const decimalDivideTool=form.refine((t):boolean=>{
  if(!operand.safeParse(t.a).success||!operand.safeParse(t.b).success||!Number(t.b))return false;
  if((t.mode==='辨析')!==(t.printed!==undefined))return false;
  if((t.mode==='移位'||t.mode==='转化')&&!t.b.includes('.')||t.givenDivisor&&t.mode!=='转化')return false;
  if(t.mode==='取值'?!t.precision:t.precision&&(!['循环','算商'].includes(t.mode)||t.precision==='一二三位'))return false;
  const w=divisionWork(t);
  return !!w&&w.right.length<=5&&w.left.length<=10&&w.demo.length<=3&&
    (!w.cycling||w.rows.some(r=>r.previous!==undefined))&&w.rows.length<=11;
},'核对除数、移位方式和商的位数，循环需由余数验证，保留几位要明确');
export function decimalDivideProblem(t:DecimalDivide,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const w=divisionWork(t)!;
  if(w.demo.join('|')!==demo.join('|')||w.fields.length!==blanks.length||keys.length!==blanks.length)
    return '请核对除法原式、示范和分步要求';
  if(w.fields.some((f,i)=>{
    const b=blanks[i];
    return keys[i].join()!==f.value||(f.type==='判断'?
      b.kind!=='choice'||b.many||b.choices.join()!==w.judgments.join():
      b.kind!=='decimalKeys'||b.mode!==f.type);
  }))return '核对商的占位、循环节、验算或近似数的末尾零';
}
