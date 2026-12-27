/**
 * 分段表共用每组的原始记录，不预存格数。上限属于当前段，下一段从上限加一开始。
 * 两组跳绳成绩可以用不同分界，归到相同等级后才按列相加。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { swipe,tap } from './book-lesson-story.ts';
export type Frequency=Extract<MathTool,{kind:'frequency'}>;
export type Sample=Frequency['groups'][number];

export function limitsOf(g:Sample){
  const limits=g.limits;
  if(!limits)return [];
  return [...limits.map((n,i)=>(i?limits[i-1]+1:0)+'～'+n),(limits.at(-1)!+1)+'及以上'];
}
export function binNames(t:Frequency){
  return t.names??limitsOf(t.groups[0]);
}
export function binIndex(t:Frequency,g:Sample,x:string|number){
  if(typeof x==='string')return binNames(t).indexOf(x);
  const limits=g.limits!,stop=limits.findIndex(high=>x<=high);
  return stop<0?limits.length:stop;
}
export function binCounts(t:Frequency,g:Sample){
  const counts=binNames(t).map(()=>0);
  for(const v of g.data)counts[binIndex(t,g,v)]++;
  return counts;
}
export function combinedCounts(t:Frequency){
  const rows=t.groups.map(g=>binCounts(t,g));
  return binNames(t).map((_,j)=>rows.reduce((sum,row)=>sum+row[j],0));
}
export const binX=(i:number,n:number)=>400+((i+.5)/n-.5)*746;
export const groupX=(i:number,n:number)=>480+((i+.5)/n-.5)*580;
export function frequencyDrawing(t:Frequency,plan:LessonLayout){
  const items=binNames(t);
  if(t.ask==='查等级'){
    t.groups.forEach(({name},k)=>plan.frames.push({phase:'group',action:tap(111,126+k*116),note:'按照'+name+'的分界判断'}));
    return;
  }
  items.forEach((item,i)=>{
    const x=groupX(i,items.length);
    plan.frames.push({phase:'group',action:t.ask==='分组'?tap(binX(i,items.length),284):swipe([x,55],[x,t.ask==='比较'?200:279]),
      note:'只看'+item+'范围里的记录'});
  });
}
