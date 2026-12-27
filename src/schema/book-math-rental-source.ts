/** 编稿时按座位数核对所有恰好坐满的租法。计费时再从所有坐得下的方案中寻找最低租金。 */
import { z } from 'zod';
import { cheapest, cost, fleetKey, fleetDemo, rentals, type Rental } from './book-math-rental.ts';
import type { MathBlank } from './book-math-lesson.ts';

const capacity=z.int().min(2).max(60), money=z.int().min(1).max(999);
const limit=z.int().min(1).max(24);
export const fleetShape={kind:z.literal('fleet'),large:limit,little:limit,current:z.literal(true).optional()};
export const rentalTool=z.strictObject({
  kind:z.literal('rental'),people:z.int().min(4).max(999),compare:z.enum(['船','车']).optional(),big:capacity,small:capacity,fee:z.tuple([money,money]).optional(),
}).refine(t=>t.big>t.small && t.people>=t.big && (
  t.compare ? !!t.fee && t.people<=24*t.small : t.people<=8*t.small && t.big<=8
),'请检查大小、租金和可摆放的数量');

export function rentalProblem(t:Rental,fields:MathBlank[],demo:string[],keys:string[][]) {
  const rows=rentals(t);
  if(t.compare){
    const best=cheapest(t),[first,total]=fields;
    if(best.length!==1||demo.length!==1||demo[0]!==fleetDemo(t))return '最低租金方案应唯一，空座也要计费';
    if(fields.length!==2||first.kind!=='fleet'||!first.current||first.large!==Math.ceil(t.people/t.big)||
      first.little!==Math.ceil(t.people/t.small)||keys[0].join()!==fleetKey(best)||total.kind!=='digits'||
      keys[1].join()!==String(cost(t,best[0])))return '按当前选择核对搭配和总价';
    return;
  }
  if(rows.length<2 || demo[0]!==fleetDemo(t)) return '请核对满座方案和租船示范';
  const match=(i:number,v:number|string)=>keys[i]?.length===1 && keys[i][0]===String(v);
  if(!t.fee){
    const first=fields[0];
    if(fields.length!==1 || first.kind!=='fleet' || first.current || first.large!==Math.ceil(t.people/t.big) ||
      first.little!==Math.ceil(t.people/t.small) || !match(0,fleetKey(rows))) return '需要记下所有恰好坐满的不同租法';
  }else{
    const best=cheapest(t), [a,b]=best[0];
    if(best.length!==1 || !rows.some(([x,y])=>x===a && y===b) || fields.length!==3 ||
      fields.some(f=>f.kind!=='digits') || !match(0,a) || !match(1,b) || !match(2,cost(t,best[0])))
      return '最低租金须对应唯一的满座方案，依次核对大船数、小船数和总租金';
  }
}
