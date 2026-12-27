/** 进率必须来自同类单位。带整份时余量应不足一整份，免得把两种数量直接拼接。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {metricUnits,metricShift,shiftDecimal} from './book-math-metric.ts';
import {changeWork,type MetricChange} from './book-math-metric-change.ts';
export const metricChangeTool=z.strictObject({
  kind:z.literal('metricChange'),value:z.string().regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,6})?$/).max(12),
  from:z.enum(metricUnits),to:z.enum(metricUnits),whole:z.int().min(1).max(99999).optional()
}).refine(t=>{
  const move=metricShift(t.from,t.to);
  if(!move||Math.abs(move)>8||shiftDecimal(t.value,move,true).length>15)return false;
  return !t.whole||move<0&&Number(t.value)>0&&Number(t.value)<10**(-move);
},'请核对换算的单位、进率和复名数中的零散部分');
export function metricChangeProblem(t:MetricChange,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {line,result}=changeWork(t),[b]=blanks;
  if(demo.join()!==line||blanks.length!==1||b.kind!=='decimalKeys'||b.mode!=='等值'||keys[0].join()!==result)
    return '换算要按进率移动小数点，别漏掉原有的整份';
}
