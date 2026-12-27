/** 两个班的科技节名单。全名在同一项目只出现一次，同名跨项目指同一个人，班级不能变。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { awardGroups,type Awards } from './book-math-awards.ts';

const room=z.union([z.literal(1),z.literal(2)]);
const entrant=z.strictObject({name:z.string().regex(/^[\p{Script=Han}]{2,3}$/u),room});
const event=z.strictObject({event:z.string().trim().min(1).max(6).regex(/^\S+$/),names:z.array(entrant).length(12)});
export const awardsTool=z.strictObject({kind:z.literal('awards'),events:z.array(event).min(1).max(2),room:room.optional()})
  .refine(t=>{
    const all=t.events.flatMap(e=>e.names);
    return t.events.length===(t.room?2:1) && new Set(t.events.map(e=>e.event)).size===t.events.length &&
      t.events.every(e=>new Set(e.names.map(n=>n.name)).size===12) &&
      all.every(n=>all.every(p=>p.name!==n.name||p.room===n.room));
  },'单项名单不能重名。按班统计两项时，核对两个不同项目中同名同学的班级');
export function awardsProblem(t:Awards,blanks:MathBlank[],keys:string[][]){
  if(!t.room)return blanks.length?'读一份名单时先分班，不填两项总人数':undefined;
  const {groups,total}=awardGroups(t,t.room);
  const results=[...groups.map(g=>g.length),total];
  if(blanks.length!==results.length||results.some((v,i)=>blanks[i].kind!=='digits'||
    keys[i].length!==1||keys[i][0]!==String(v)))return '按班分别数两项，再把两项都获奖的同学只数一次';
}
