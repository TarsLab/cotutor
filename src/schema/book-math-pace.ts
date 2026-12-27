/** 比较两人步速的等时模型。全程用同一把尺，走完停住。只在换算出整米时放大到一分钟。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe} from './book-lesson-story.ts';

export type Pace=Extract<MathTool,{kind:'pace'}>;
export const paceX=(n:number,max:number)=>132+560*n/max;
export const paceY=(i:number)=>83+i*103;

export function paceModel(t:Pace) {
  const [a,b]=t.walks;
  const until=Math.max(a.minutes,b.minutes), near=Math.min(a.minutes,b.minutes);
  const limit=Math.max(a.metres,b.metres);
  const first=near===until?1:near;
  const compare=a.minutes===b.minutes?'同时间':a.metres===b.metres?'同路程':'每分钟';
  const gap=a.metres*b.minutes-b.metres*a.minutes;
  const winner=gap===0?'一样快':gap>0?a.name:b.name;
  const speeds=t.walks.map(w=>w.metres/w.minutes);
  const compute=compare==='每分钟'?t.walks.filter(w=>w.minutes>1):[];
  const line=compare==='同时间'?'同走'+until+'分钟，比较路程':
    compare==='同路程'?'同走'+limit+'米，比较时间':'都换成每分钟走的路程';
  const answer=winner==='一样快'?winner:winner+'走得快';
  const demo=[line,...(compare==='每分钟'?[t.walks.map((w,i)=>w.name+speeds[i]+'米/分').join('，')]:[]),answer];
  return {until,near,limit,first,compare,winner,speeds,compute,demo};
}

export function walkPositions(t:Pace,minute:number,zoom=false) {
  const {limit,speeds}=paceModel(t);
  const scale=zoom?Math.max(...speeds):limit;
  return t.walks.map(({name,minutes,metres},i)=>{
    const end=zoom?speeds[i]:metres;
    const now=zoom?1:Math.min(minutes,Math.max(0,minute));
    const x=paceX(now===minutes?metres:now*speeds[i],scale);
    return {name,minutes,metres,x,finish:paceX(end,scale),y:paceY(i),arrived:now===minutes};
  });
}

export function paceDrawing(t:Pace,plan:ReturnType<typeof layout>) {
  const {first,until,compare}=paceModel(t);
  plan.add('ready',tap(132,paceY(0)),undefined,'两人从同一条起点线开始走');
  const mid=paceX(first,until);
  const move=(a:number,b:number)=>b-a<46?tap(b,278):swipe([a,278],[b,278]);
  plan.add('move',move(132,mid),undefined,first===1?'看第一分钟':'先停在有人到达的那一分钟');
  plan.add('move',move(mid,692),undefined,'把时间推到两人都走完');
  if(compare==='每分钟') plan.add('group',tap(400,279),undefined,'放大到每人各走一分钟');
  plan.add('result',tap(375,paceY(1)),undefined,'用一样的时间或路程比快慢');
}
