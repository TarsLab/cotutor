/** 三组同轮次、无并列的计分表。首轮只排一次，其后核对本轮、分组小计和累计名次。 */
import { sameMathValues } from './book-math-values.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {scoreWork,type RunningScores} from './book-math-running-scores.ts';
const score=z.string().regex(/^(0|[1-9]\d{0,2})(\.\d{1,2})?$/);
export const runningScoresTool=z.strictObject({kind:z.literal('runningScores'),
  names:z.array(z.string().trim().min(1).max(4).regex(/^[^、＜＞]+$/)).length(3),
  scores:z.array(z.array(score).min(1).max(5)).length(3),
}).refine(t=>t.scores.length===3&&t.scores.every(v=>v.length===t.scores[0].length&&v.length>0)&&
  new Set(t.names).size===3&&!scoreWork(t).tied,'需要三组同轮次、不并列的成绩');
export function runningScoresProblem(t:RunningScores,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=scoreWork(t);
  if(blanks.length!==w.keys.length||demo.join('|')!==w.demo.join('|')||blanks.some((b,i)=>
    keys[i].length!==1||keys[i][0]!==w.keys[i]||(i===0||i===4?b.kind!=='rankCards'||!sameMathValues(b.names,t.names):
      b.kind!=='decimalKeys'||b.mode!=='等值')))return '核对本轮名次、每组累计和累计名次';
}
