/** 改写允许等值的写法，近似数要求指定的精度。编稿时复算每一个进位和两个相邻整数。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {approxWork,type DecimalApprox} from './book-math-decimal-approx.ts';
export const decimalApproxTool=z.strictObject({
  kind:z.literal('decimalApprox'),value:z.string().regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,6})?$/).max(13),
  unit:z.enum(['万','亿']).optional(),places:z.int().min(0).max(2).optional(),between:z.literal(true).optional()
}).refine(t=>t.unit?!t.value.includes('.')&&!t.between:
  t.places!==undefined&&t.value.includes('.')&&(!t.between||t.places===0&&/[1-9]/.test(t.value.split('.')[1])),
'选择所需的大数单位或要保留的位数，找相邻整数时应当有非零小数部分');
export function decimalApproxProblem(t:DecimalApprox,blanks:MathBlank[],demo:string[],keys:string[][]){
  const work=approxWork(t);
  if(demo.join('|')!==work.demo.join('|')||blanks.length!==work.keys.length||blanks.some((b,i)=>
    keys[i].join()!==work.keys[i]||(i===blanks.length-1?b.kind!=='decimalKeys'||b.mode!==(work.rounded?'原样':'等值'):b.kind!=='digits')))
    return '请按原数和指定单位核对保留的位数、下一位数字和进位';
}
