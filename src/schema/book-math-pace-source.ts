/** 只把已知路程和分钟数交给答卷。同路程能直接比较的题，不强求把速度算成整数。 */
import {z} from 'zod';
import {paceModel,type Pace} from './book-math-pace.ts';
import type {MathBlank} from './book-math-lesson.ts';

const walk=z.strictObject({name:z.string().trim().min(1).max(3).regex(/^[^\r\n]+$/),
  minutes:z.int().min(1).max(20),metres:z.int().min(1).max(9999)});
export const paceTool=z.strictObject({kind:z.literal('pace'),walks:z.tuple([walk,walk])})
  .refine(({walks:[a,b]})=>a.name!==b.name&&a.name!=='一样快'&&b.name!=='一样快'&&Math.max(a.minutes,b.minutes)>1,
    '请给出两人的路程和时间，至少一人走两分钟以上');

export function paceProblem(t:Pace,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const w=paceModel(t),last=blanks.at(-1);
  if(w.compute.some(v=>v.metres%v.minutes)) return '需要先求每分钟路程时，使用整米数';
  if(demo.join('|')!==w.demo.join('|')) return '请按这两段路程和时间比较步速';
  if(blanks.length!==w.compute.length+1||w.compute.some((v,i)=>blanks[i].kind!=='digits'||
    blanks[i].label!==v.name||blanks[i].suffix!=='米/分'||keys[i].join()!==String(v.metres/v.minutes)))
    return '只在两种条件都不同时，按两人的顺序填待求的速度';
  if(last?.kind!=='choice'||last.many||last.choices.length!==3||
    [...t.walks.map(v=>v.name),'一样快'].some(s=>!last.choices.includes(s))||keys.at(-1)?.join()!==w.winner)
    return '请按两人实际速度核对快慢';
}
