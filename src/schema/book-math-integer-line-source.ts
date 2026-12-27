/** 大数数线的已知点要在同一把等距尺上。八位数标签保持同排至少三格的距离。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { arrowIndices, lineDemo, lineEnd, lineStep, numberOnLine } from './book-math-integer-line.ts';
const pos=z.int().min(0).max(14),value=z.int().min(0).max(99999999);
const row=z.array(pos).min(1).max(4);
const shape=z.strictObject({
  kind:z.literal('integerLine'), known:z.array(z.tuple([pos,value])).min(2).max(4),above:row,below:row,
});
export type IntegerLine=z.infer<typeof shape>;
export const integerLineTool=shape.refine(t=>{
  const given=t.known.map(([x])=>x),low=[...given,...t.below].sort((a,b)=>a-b);
  const points=[...given,...arrowIndices(t)];
  return given[0]===0 && given.every((v,i)=>!i||v>given[i-1]) && t.below.every((v,i)=>!i||v>t.below[i-1]) &&
    new Set(points).size===points.length && [t.above,low].every(a=>a.every((v,i)=>!i||v-a[i-1]>=3)) &&
    Number.isInteger(lineStep(t)) && lineStep(t)>0 && numberOnLine(t,lineEnd(t))<=99999999 &&
    t.known.every(([i,v])=>numberOnLine(t,i)===v);
},'请核对大数数线的间隔、已知数和同排箭头的位置');
export function integerLineProblem(t:IntegerLine,blanks:MathBlank[],demo:string[],keys:string[][]){
  const points=arrowIndices(t);
  if(blanks.length!==points.length || blanks.some((b,i)=>b.kind!=='digits'||keys[i]?.length!==1||
    keys[i][0]!==String(numberOnLine(t,points[i]))) || demo.length!==2 || lineDemo(t).some((s,i)=>s!==demo[i]))
    return '请先上后下，从左往右核对数线各箭头所指的数';
}
