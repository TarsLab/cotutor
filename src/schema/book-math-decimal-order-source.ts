/** 比较时先检查单位，排次序时只允许互不相同的量。每个人名跟着同一张成绩卡。 */
import { z } from 'zod';
import { orderAfter,orderSign,hundredths,type DecimalOrder } from './book-math-decimal-order.ts';
import type { MathBlank } from './book-math-lesson.ts';

const item=z.strictObject({
  value:z.string().regex(/^(?:(?:0|[1-9]\d?)(?:\.\d{1,2})?|[1-9]\d?\/100|[1-9]\/10)$/),
  unit:z.enum(['米','分米','元']).optional(),name:z.string().trim().min(1).max(3).optional(),
}).refine(v=>v.unit!=='分米'||/^\d{1,2}$/.test(v.value),'分米用整数表示');
export const decimalOrderTool=z.strictObject({
  kind:z.literal('decimalOrder'),mode:z.enum(['compare','ascending','descending','names']),
  items:z.array(item).min(2).max(4),strips:z.literal(true).optional(),
}).refine(t=>{
  const list=t.items,values=list.map(hundredths);
  if(new Set(list.map(v=>v.unit==='分米'?'米':v.unit)).size!==1)return false;
  if(t.mode==='compare')return list.length===2&&list.every(v=>!v.name)&&
    (!t.strips||list.every(v=>!v.unit&&/^[0-2]\.\d$/.test(v.value)));
  if(t.strips||new Set(values).size!==list.length||list.some(v=>!v.value.includes('.')||v.unit==='分米'))return false;
  const names=list.map(v=>v.name);
  return names.some(Boolean)?names.every(Boolean)&&new Set(names).size===names.length:t.mode!=='names';
},'请核对可比的单位、分格图范围、成绩和名次');
export function decimalOrderProblem(t:DecimalOrder,blanks:MathBlank[],keys:string[][]){
  if(t.mode==='compare'){
    const b=blanks[0];
    if(blanks.length!==1||b.kind!=='choice'||b.many||keys[0].length!==1||keys[0][0]!==orderSign(t))
      return '比较符号要和同一单位下的两个数量相符';
    return;
  }
  const byName=t.mode==='names';
  if(t.items.length!==blanks.length||orderAfter(t,blanks.length).some((k,i)=>{
    const v=t.items[k],b=blanks[i];
    if(byName)return b.kind!=='choice'||b.many||keys[i].length!==1||keys[i][0]!==v.name;
    return !(b.kind==='expression'||b.kind==='choice'&&!b.many)||keys[i][0]!==v.value||
      keys[i].some(s=>!/^\d{1,2}\.\d{1,2}$/.test(s)||hundredths({value:s})!==hundredths(v));
  }))return '请核对从大到小或从小到大的顺序，以及每个成绩对应的人名';
}
