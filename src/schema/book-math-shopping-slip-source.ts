/** 商品名用于关联孩子挑选的两件商品与后面的计价格。金额以元给出，最多保留到分。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {slipWork,type ShoppingSlip} from './book-math-shopping-slip.ts';
const amount=z.int().min(1).max(9999);
const item=z.strictObject({name:z.string().trim().min(1).max(5).regex(/^[^、]+$/),
  price:z.string().regex(/^(?:0|[1-9]\d{0,2})(?:\.\d{1,2})?$/)});
export const shoppingSlipTool=z.strictObject({kind:z.literal('shoppingSlip'),
  items:z.array(item).min(2).max(4),cash:amount.optional(),pair:z.literal(true).optional(),
  offer:z.strictObject({every:amount,off:amount}).optional(),
}).refine(t=>t.items.length>=2&&new Set(t.items.map(v=>v.name)).size===t.items.length&&
  !!t.offer!==!!t.cash&&(!t.pair||t.items.length>=3&&slipWork(t).rows.length>=2)&&(!t.offer||t.offer.off<t.offer.every)&&
  (!t.cash||slipWork(t).sample.change>=0),'区分满减和现金找零，商品名不能重复，现金应足够，任选两件应有至少两种可行搭配');
export function shoppingSlipProblem(t:ShoppingSlip,blanks:MathBlank[],demo:string[],keys:string[][],coupled:boolean){
  const w=slipWork(t),index=Number(!!t.pair);
  if(!!t.pair!==coupled||blanks.length!==w.sample.keys.length||demo.join('|')!==w.demo.join('|')||
    blanks.some((b,i)=>{
      if(keys[i].length!==w.rows.length||w.rows.some((r,j)=>r.keys[i]!==keys[i][j]))return true;
      if(i<index)return b.kind!=='choice'||!b.many||b.choices.join()!==t.items.map(v=>v.name).join();
      if(t.offer&&i===index+1)return b.kind!=='digits';
      return b.kind!=='decimalKeys'||b.mode!=='等值';
    }))return '请按购物小票逐组核对原价、减免与应付或找零';
}
