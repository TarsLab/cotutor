/** 从同一份摆法得到示范和题格答案。写规律时必须用通式，数值题按指定的项核对。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {growthTasks,growthAnswers,type GrowthRows} from './book-math-growth-rows.ts';
export const growthRowsTool=z.strictObject({kind:z.literal('growthRows'),task:z.enum(growthTasks)});
export function growthRowsProblem(t:GrowthRows,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=growthAnswers(t);
  if(blanks.length!==a.keys.length||a.demo.join('|')!==demo.join('|')||blanks.some((b,i)=>
    keys[i].join()!==a.keys[i]||b.kind!==(/^\d+$/.test(a.keys[i])?'digits':'letterKeys')))
    return '按每一步增加的部分核对数值、含字母的式子和等式';
}
