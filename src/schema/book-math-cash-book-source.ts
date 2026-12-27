/** 教案只写期初和逐笔收支，算出的五格按百到分核对。表内记录的结存与合计需要在现有栏宽内。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {cashWork,columns} from './book-math-cash-book.ts';
const spec=z.strictObject({kind:z.literal('cashBook'),opening:z.int().min(0).max(99999),
  entries:z.array(z.int().min(-99999).max(99999).refine(n=>n!==0)).min(1).max(12),
  ask:z.union([z.int().min(0),z.enum(['收入','支出','结存'])])});
export type CashBookSpec=z.infer<typeof spec>;
export const cashBookTool=spec.refine(t=>{
  if(typeof t.ask==='number'&&t.ask>=t.entries.length)return false;
  let balance=t.opening;
  if(!t.entries.every(n=>{balance+=n;return balance>=0&&balance<=99999}))return false;
  const {amount}=cashWork(t);
  return amount>=10000&&amount<=99999;
},'按分填写每笔收支，所求金额应占满百到分五格');
export function cashBookProblem(t:CashBookSpec,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=cashWork(t);
  if(blanks.length!==5||demo.join('|')!==w.demo.join('|')||blanks.some((b,i)=>
    b.kind!=='decimalKeys'||b.mode!=='原样'||b.label!==columns[i]||keys[i].join()!==w.digits[i]))
    return '请按上笔结存和本笔收支检查五格，合计时上月结存只用一次';
}
