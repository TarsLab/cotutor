/** 端面按层数确定底层，示例必须区分每行配对数与一堆总数。 */
import {z} from 'zod';
import {stackCounts,type StackRows} from './book-math-stack-rows.ts';
import type {MathBlank} from './book-math-lesson.ts';
export const stackRowsTool=z.strictObject({kind:z.literal('stackRows'),top:z.int().min(1).max(6),layers:z.int().min(2).max(9)});
export function stackRowsProblem(t:StackRows,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=stackCounts(t);
  if(blanks.length!==5||a.demo.join('|')!==demo.join('|')||blanks.some((b,i)=>b.kind!=='digits'||
    b.suffix!==(i===2?'层':'根')||keys[i].join()!==a.keys[i]))return '核对顶层、底层、层数、每行配对数和单堆总根数';
}
