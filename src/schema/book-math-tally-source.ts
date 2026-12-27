/** 记录单不收现成的计数，制包时按记号验算。姓名调换左右时，两列的票数也要一起调换。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import type { Tally } from './book-math-tally.ts';
const record=z.strictObject({
  name:z.string().trim().min(1).max(4).regex(/^\S+$/),
  marks:z.string().regex(/^(?:正{1,12}|正{0,11}[1-4]|√{1,12}|○{1,12})$/),
});
export const tallyTool=z.strictObject({
  kind:z.literal('tally'),rows:z.array(record).min(1).max(4),
  ask:z.enum(['笔画','计数','首项已知','姓名和票数','最多','最多最少','观察','合计','相差']),
}).refine(({rows,ask})=>{
  if(ask==='笔画')return rows.length===1&&rows[0].marks==='正';
  return new Set(rows.map(r=>r.name)).size===rows.length&&
    (ask==='姓名和票数'||ask==='相差'?rows.length===2:rows.length>=2);
},'每行名称不同，写笔画用一个正字，交换姓名和票数用两行记录');

export function tallyValue(marks:string){
  return Array.from(marks).reduce((n,m)=>n+(m==='正'?5:m==='○'||m==='√'?1:Number(m)),0);
}
export function tallyProblem(t:Tally,blanks:MathBlank[],keys:string[][],coupled=false){
  const values=t.rows.map(r=>tallyValue(r.marks));
  const named=t.ask==='姓名和票数',names=t.rows.map(r=>r.name);
  const first=(n:number)=>names[values.indexOf(n)];
  const extremes=t.ask==='最多'?[Math.max(...values)]:t.ask==='最多最少'?[Math.max(...values),Math.min(...values)]:[];
  if(extremes.some(n=>values.filter(v=>v===n).length!==1))return '选最值时只能有一项符合条件';
  const answers=t.ask==='笔画'?[5,5]:t.ask==='观察'?[]:named?[...names,...values]:
    t.ask==='合计'?[values.reduce((a,b)=>a+b,0)]:t.ask==='相差'?[Math.abs(values[0]-values[1])]:
    extremes.length?extremes.map(first):values.slice(t.ask==='首项已知'?1:0);
  if(coupled!==named||blanks.length!==answers.length||answers.some((a,i)=>
    blanks[i].kind!==(typeof a==='string'?'choice':'digits')||
    keys[i].length!==(named?2:1)||keys[i][0]!==String(a)||named&&keys[i][1]!==String(answers[i^1])))
    return '逐行核对记录，交换姓名时须连同相应的票数一起交换';
}
