/** 中间价题面仅有两个金额，日期和牌价由使用者填写。检查示范能否依次还原整张表。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {exchangeExample,exchangeUnits,type ExchangeSheet} from './book-math-exchange-sheet.ts';
const amount=z.string().regex(/^(?:0|[1-9]\d{0,3})(?:\.\d{1,2})?$/).refine(s=>Number(s)>0);
export const exchangeSheetTool=z.strictObject({kind:z.literal('exchangeSheet'),dollars:amount,yuan:amount});
export function exchangeSheetProblem(t:ExchangeSheet,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=exchangeExample(t);
  if(w.demo.join('|')!==demo.join('|')||blanks.length!==w.values.length||blanks.some((b,i)=>
    b.kind!=='decimalKeys'||b.mode!==(i===6?'等值':'原样')||b.suffix!==exchangeUnits[i]||keys[i].join()!==w.values[i]))
    return '核对示例的日期、牌价、正向和反向的换算，留意一百日元与指定精度';
}
