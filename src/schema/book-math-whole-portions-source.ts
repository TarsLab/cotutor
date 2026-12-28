/** 将整份数、余下的实际量和装完所需件数分开核对。独立作答只给总数、每份量和问题。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {portionWork,type WholePortions} from './book-math-whole-portions.ts';
const amount=z.string().regex(/^(?:0|[1-9]\d{0,4})(?:\.\d{1,3})?$/).refine(s=>Number(s)>0);
export const wholePortionsTool=z.strictObject({
  kind:z.literal('wholePortions'),total:amount,size:amount,
  unit:z.enum(['千克','元','米','升','千米','吨','平方米','人','个']),item:z.enum(['瓶','个','本','次','辆','段','盒','包','份','组','间','块','条','根','袋','箱']),
  goal:z.enum(['整份','装完','两问']),
}).refine((t):boolean=>amount.safeParse(t.total).success&&amount.safeParse(t.size).success&&
  portionWork(t).containers<=32,'数量要大于零，图中最多可试分三十二份');
export function wholePortionsProblem(t:WholePortions,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=portionWork(t);
  if(w.demo.join('|')!==demo.join('|')||blanks.length!==w.fields.length||w.fields.some((f,i)=>{
    const b=blanks[i];
    return b.kind!=='decimalKeys'||b.mode!=='等值'||b.suffix!==f.suffix||keys[i].join()!==f.value;
  }))return '按每份的用量核对整份、余量和装完所需的件数';
}
