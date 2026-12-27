/** 单组要判定能否闭合，选数和选棒按题面的可用根数完整枚举。给出的长度不能带有预填的判定。 */
import {z} from 'zod';
import {stickWork} from './book-math-stick-triangle.ts';
import type {MathBlank} from './book-math-lesson.ts';
const spec=z.strictObject({kind:z.literal('stickTriangle'),lengths:z.array(z.int().min(1).max(20)).min(2).max(6)});
export type StickTriangleSpec=z.infer<typeof spec>;
export const stickTriangleTool=spec.refine(t=>{
  if(![2,3,6].includes(t.lengths.length))return false;
  const {single,count,rows,free}=stickWork(t);
  return rows.length<=(free?12:8)&&(single||count>0&&count<=(free?11:5))&&rows.every(s=>Math.max(...s)<=Math.min(...s)*12);
},'给三根、两根或六根小棒，按长短去重后应能逐次试摆');
export function stickTriangleProblem(t:StickTriangleSpec,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {choices,key,single,count,free,demo:lines}=stickWork(t),[b,c]=blanks;
  if(blanks.length!==(single||free?1:2)||b.kind!=='choice'||!!b.many===single||b.choices.join('|')!==choices.join('|')||
    keys[0].join()!==key||demo.join('|')!==lines.join('|')||c&&(c.kind!=='digits'||keys[1].join()!==String(count)))
    return '按小棒的实际根数和长度核对可以围成的三角形';
}
