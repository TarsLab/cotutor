/** 计时法答格可按时分或数字钟书写。营业时间只能累计指定的时间段，空当不计入。 */
import { z } from 'zod';
import { clockText,hourPart,type DayClock } from './book-math-day-clock.ts';
import type { MathBlank } from './book-math-lesson.ts';
const minute=z.int().min(0).max(1440);
const ranges=z.array(z.tuple([minute,minute])).min(1).max(2);
export const dayClockTool=z.strictObject({
  kind:z.literal('dayClock'),
  view:z.discriminatedUnion('mode',[
    z.strictObject({mode:z.literal('read'),minute,to:z.enum(['24时','普通'])}),
    z.strictObject({mode:z.literal('span'),ranges,task:z.enum(['观察','时长','整天','作息'])}),
  ]),
}).refine(({view:v})=>{
  if(v.mode==='read')return true;
  if(!v.ranges.every(([a,b],i)=>b>a&&(!i||a>=v.ranges[i-1][1])))return false;
  if(v.task==='整天')return v.ranges.length===2&&v.ranges.flat().join(',')==='0,720,720,1440';
  return v.task!=='作息'||v.ranges.length===1;
},'时间段须前后有序、不重叠，整天以正午为界');

export function clockForms(m:number,twelve:boolean){
  const digital=clockText(m,twelve),h=twelve?(hourPart(m)%12||12):hourPart(m);
  const tail=m%60,word=tail?tail+'分':'';
  const forms=[digital,digital.padStart(5,'0'),h+'时'+word,h+'点'+word];
  if(tail===30)forms.push(h+'时半',h+'点半');
  if(tail===0)forms.push(h+'时00分',h+'时0分');
  return [...new Set(forms)];
}

export function dayClockProblem({view:v}:DayClock,blanks:MathBlank[],keys:string[][]){
  if(!blanks.length)return;
  if(v.mode==='read'){
    // 书上已印出「下午（ ）时」时只填小时数，不能把有分钟的时刻截短。
    if(blanks.length===1&&blanks[0].kind==='digits'){
      const hour=hourPart(v.minute),expected=v.to==='普通'?hour%12||12:hour;
      if(v.minute%60||keys[0].length!==1||keys[0][0]!==String(expected))
        return '只填小时数的格子须对应整点，并按题目的计时法填写';
      return;
    }
    const forms=clockForms(v.minute,v.to==='普通');
    if(blanks.length!==1||blanks[0].kind!=='text'||keys[0].some(s=>!forms.includes(s)))
      return '请用同一时刻对应的时分或数字钟写法，下午和晚上换算时只改小时数';
    return;
  }
  const spans=v.ranges.map(([a,b])=>b-a);
  const parts=(n:number)=>n%60?[hourPart(n),n%60]:[hourPart(n)];
  const expected=v.task==='整天'?[24,2]:v.task==='时长'?[...spans.flatMap(parts),
    ...(spans.length>1?parts(spans[0]+spans[1]):[])]:[];
  if(blanks.length!==expected.length||blanks.some((b,i)=>b.kind!=='digits'||keys[i].length!==1||keys[i][0]!==String(expected[i])))
    return '逐段核对经过的小时和分，整小时省去零分。多段再合计，整天核对小时和时针圈数';
}
