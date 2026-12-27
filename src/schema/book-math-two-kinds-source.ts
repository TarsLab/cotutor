/** 编稿核对两种单位量能否凑成指定的整数总量。抢答扣分从全部得分开始，避免要求学生用负数运算。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {exchangeWork,type TwoKinds} from './book-math-two-kinds.ts';

const label=z.string().trim().min(1).max(4);
export const twoKindsTool=z.strictObject({kind:z.literal('twoKinds'),start:z.enum(['少','多']),
  count:z.int().min(2).max(40),total:z.int().positive().max(3960),names:z.tuple([label,label]),
  values:z.tuple([z.int().min(-99).max(98),z.int().positive().max(99)]),piece:label,unit:label,
}).refine(({values:[a,b],names,count,total,start})=>names[0]!==names[1]&&a!==0&&b>a&&(a>0||start==='多')&&
  a*count<total&&total<b*count&&(total-a*count)%(b-a)===0,'核对两类物品的个数、单位量和目标总量');
export function twoKindsProblem(t:TwoKinds,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=exchangeWork(t);
  if(blanks.length!==4||demo.join('|')!==w.demo.join('|')||
    blanks.some((b,i)=>b.kind!=='digits'||keys[i].join()!==w.keys[i]))
    return '请按假设的总量、每次变化、两类物品的个数依次核对';
}
