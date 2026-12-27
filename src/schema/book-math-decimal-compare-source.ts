/** 限制题面宽度和换算后的列数。不同种类的量不能直接比较，原圈只接受相应的一个符号。 */
import {z} from 'zod';
import {metricUnits,convertedAmount,alignedDecimals} from './book-math-metric.ts';
import type {MathBlank} from './book-math-lesson.ts';
import {compareColumns,type DecimalCompare} from './book-math-decimal-compare.ts';
export const metricItem=z.strictObject({value:z.string().regex(/^(?:0|[1-9]\d{0,8})(?:\.\d{1,8})?$/),unit:z.enum(metricUnits)});
export const decimalCompareTool=z.strictObject({kind:z.literal('decimalCompare'),items:z.tuple([metricItem,metricItem]),to:z.enum(metricUnits)})
.refine(t=>{
  const values=t.items.map(v=>convertedAmount(v,t.to));
  if(!values.every((v):v is string=>!!v)||t.items.some(v=>v.value.length+2*v.unit.length>14))return false;
  const {left,right}=alignedDecimals(values);
  return left<=5&&right<=4&&left+right<=6;
},'请核对单位、原数和对齐后的位数');
export function decimalCompareProblem(t:DecimalCompare,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {sign,line}=compareColumns(t),[b]=blanks;
  if(demo.join()!==line||blanks.length!==1||b.kind!=='choice'||b.many||keys[0].join()!==sign)
    return '统一单位，比较第一处不同的数位，再回到原顺序写符号';
}
