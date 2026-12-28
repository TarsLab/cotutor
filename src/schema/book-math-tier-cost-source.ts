/** 题面只传原题的数据和计费场景。验收时按段算每个金额，特别核对门槛和零头。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {tierWork,type TierCost} from './book-math-tier-cost.ts';
export const tierCostTool=z.strictObject({kind:z.literal('tierCost'),scene:z.enum(['里程','用水','停车']),
  amount:z.int().min(1).max(240),spent:z.int().min(0).max(9999).optional()})
  .refine(t=>(t.scene==='停车')===(t.spent!==undefined)&&(t.scene==='用水'?t.amount%10===0:t.amount<=100),
    '水费按整吨，里程和停车时间按十分之一计，停车题还要给购物金额');
export function tierCostProblem(t:TierCost,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=tierWork(t);
  if(w.demo.join('|')!==demo.join('|')||blanks.length!==w.values.length||
    blanks.some((b,i)=>b.kind!=='decimalKeys'||b.mode!=='等值'||b.suffix!==w.units[i]||keys[i].join()!==w.values[i]))
    return '请核对免费部分、两段的数量与单价、零头和总费用';
}
