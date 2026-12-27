/** 同一条时间带从午夜到午夜，分钟同时驱动两根针和指尖。24:00 保留在右端，不能回绕成左端的 0。 */
import { tap,swipe,type Point } from './book-lesson-story.ts';
import { handEnd } from './book-math-turn-series.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import type { MathTool } from './book-math-lesson.ts';
export type DayClock=Extract<MathTool,{kind:'dayClock'}>;
export type TimeRange=[number,number];
export const dayX=(minutes:number)=>64+672*minutes/1440;
export const dayY=254;
export const hourPart=(m:number)=>Math.floor(m/60);
export const clockText=(m:number,twelve=false)=>{
  const hour=twelve?(hourPart(m)%12||12):hourPart(m);
  return hour+':'+String(m%60).padStart(2,'0');
};
export function clockPeriod(m:number){
  if(m===0||m===1440)return '午夜';
  if(m<360)return '凌晨';
  if(m<720)return '上午';
  if(m===720)return '正午';
  return m<1140?'下午':'晚上';
}
export const timeLength=(n:number)=>
  (n>=60?hourPart(n)+'小时':'')+(n%60||!n?n%60+'分':'');
export const clockCenter:Point=[170,113];
export const handPoints=(m:number)=>({
  hour:handEnd(m*.5,52,clockCenter),minute:handEnd(m*6,73,clockCenter),
});

// 普通计时从所在半天的起点量，正午和午夜都在完整一段的端点上。
export function timePath(t:DayClock):TimeRange[]{
  const v=t.view;
  return v.mode==='read'?[[v.minute>720?720:0,v.minute]]:v.ranges;
}
export function clockProgress(t:DayClock,progress:number){
  const paths=timePath(t),read=t.view.mode==='read';
  const tracks=paths.map(([from,to],i)=>{
    const done=Math.max(0,Math.min(1,progress-1-i));
    return {from,to,now:Math.round(from+done*(to-from)),done};
  });
  const at=Math.max(0,Math.min(tracks.length-1,Math.floor(progress-1)));
  // 独立时段之间有休息时，结束第一段后先停在原点上，再开始第二段。
  const current=tracks[at];
  const position=at&&current.done===0?tracks[at-1].to:current.now;
  return {tracks,position,minute:read?paths[0][1]:position};
}
export function dayClockDrawing(t:DayClock,plan:LessonLayout){
  const paths=timePath(t),read=t.view.mode==='read';
  const origin=paths[0][0],end=paths.at(-1)![1];
  plan.frames.push({phase:'ready',action:read?tap(...handPoints(end).minute):tap(dayX(origin),dayY),
    note:read?'先看分针和时针':'找到起始时刻'});
  for(const [from,to] of paths){
    const p:Point=[dayX(from),dayY],q:Point=[dayX(to),dayY];
    plan.frames.push({phase:'move',action:q[0]-p[0]>=66?swipe(p,q):tap(...q),
      note:read?'找出时刻在一天中的位置':'只计这一段的时长'});
  }
  plan.frames.push({phase:'group',action:tap(531,140),note:read?'保持分钟数不变，比较两种读法':'分别读终点与经过的时间'});
}
