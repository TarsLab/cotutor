/** 时间条按整秒记录到达的位置。限定初速不向上，避免图中一次经过同一个位置两次。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {fallData,type FallIntervals} from './book-math-fall-intervals.ts';
export const fallIntervalsTool=z.strictObject({kind:z.literal('fallIntervals'),firstDM:z.int().min(1).max(99),
  deltaDM:z.int().min(1).max(99),seconds:z.int().min(2).max(4)}).refine(t=>t.firstDM*2>=t.deltaDM,'前一秒路程和每秒增加量不符');
export function fallIntervalsProblem(t:FallIntervals,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=fallData(t);
  if(w.demo.join()!==demo.join()||blanks.length!==w.keys.length||blanks.some((b,i)=>
    b.kind!=='decimalKeys'||b.mode!=='等值'||b.suffix!=='米'||keys[i].join()!==w.keys[i]))
    return '请核对每一秒的下落路程以及总高度';
}
