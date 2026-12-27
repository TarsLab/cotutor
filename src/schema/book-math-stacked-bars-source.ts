/** 进出口堆叠图按年份核对两个金额和整条的合计，两段必须能在同一刻度轴上表示并分别读数。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {type StackedBars,stackWork} from './book-math-stacked-bars.ts';
const amount=z.int().min(1).max(999999);
export const stackedBarsTool=z.strictObject({kind:z.literal('stackedBars'),step:z.int().min(1).max(125000),
  column:z.int().min(0).max(4),rows:z.array(z.tuple([z.int().min(1900).max(2200),amount,amount])).length(5)
}).refine(t=>t.rows.every(([year,a,b],i)=>a+b<=8*t.step&&Math.min(a,b)>=1.5*t.step&&
  (i===0||year>t.rows[i-1][0])),'请核对堆叠图年份及共同刻度');
export function stackedBarsProblem(t:StackedBars,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=stackWork(t);
  if(blanks.length!==3||demo.join('|')!==w.demo.join('|')||blanks.some((b,i)=>b.kind!=='digits'||keys[i].join()!==w.keys[i]))
    return '请按同一年的出口额、进口额和合计的顺序读数';
}
