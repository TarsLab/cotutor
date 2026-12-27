/** 原表数据允许一位小数，核对合计先转成十分之一，避免直接相加产生多余的尾数。 */
import { z } from 'zod';
import type { StatTable } from './book-math-stat-table.ts';
import type { MathBlank } from './book-math-lesson.ts';
const title=z.string().trim().min(1).max(6).regex(/^\S+$/);
export const statTableTool=z.strictObject({
  kind:z.literal('statTable'),topic:title,items:z.array(title).min(2).max(6),
  rows:z.array(z.strictObject({name:title,values:z.array(z.number().min(0).max(9999).refine(n=>Number.isInteger(n*10))).min(2).max(6)})).min(1).max(3),
  vertical:z.literal(true).optional(),byItem:z.literal(true).optional(),
  ask:z.enum(['移入','观察','最多','各组合计','合计和最多']),from:z.int().min(0).max(2).optional(),
}).refine(({items,rows,from,ask,byItem})=>{
  if(ask==='移入'?(from===undefined||from>=rows.length||byItem):from!==undefined)return false;
  return rows.every(r=>r.values.length===items.length)&&
    new Set(items).size===items.length&&new Set(rows.map(r=>r.name)).size===rows.length;
},'合表时要对准一个组，各组项目顺序和个数都相同');
export function statTableProblem(t:StatTable,blanks:MathBlank[],keys:string[][]){
  const tenths=t.rows.map(r=>r.values.reduce((a,b)=>a+b*10,0));
  if(tenths.length>1)tenths.push(tenths.reduce((a,b)=>a+b,0));
  const totals=tenths.map(n=>n/10);
  const answers:(string|number)[]=t.ask==='移入'?[...t.rows[t.from!].values]:
    t.ask==='各组合计'||t.ask==='合计和最多'?totals:[];
  if(t.ask==='最多'||t.ask==='合计和最多'){
    for(const {values} of t.rows){
      const high=Math.max(...values);
      if(values.indexOf(high)!==values.lastIndexOf(high))return '有并列最多的项目，请让孩子说明发现';
      answers.push(t.items[values.indexOf(high)]);
    }
  }
  if(blanks.length!==answers.length||answers.some((a,i)=>blanks[i].kind!==(typeof a==='string'?'choice':Number.isInteger(a)?'digits':'expression')||
    keys[i].length!==1||keys[i][0]!==String(a)))
    return '按同一组逐项核对原表，检查合计和最多的项目';
}
