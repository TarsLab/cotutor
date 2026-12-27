/** 单轮成绩与当前累计分开排。把百分之一分作为一个整数单位，以免小数近似误差导致名次不稳定。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe} from './book-lesson-story.ts';
export type RunningScores=Extract<MathTool,{kind:'runningScores'}>;
export type ScoreRows={names:string[];scores:string[][]};
function hundredths(s:string){
  const [n,d='']=s.split('.');
  return 100*Number(n)+Number(d.padEnd(2,'0'));
}
const format=(n:number)=>Math.floor(n/100)+'.'+String(n%100).padStart(2,'0');
export function scoreWork({names,scores}:ScoreRows){
  const round=scores[0].length,first=round===1;
  const raw=scores.map(row=>row.map(hundredths));
  const current=raw.map(row=>row[round-1]),sum=raw.map(row=>row.reduce((a,b)=>a+b,0));
  const old=sum.map((n,i)=>n-current[i]);
  const ordered=(v:number[])=>v.map((_,i)=>i).sort((a,b)=>v[b]-v[a]).map(i=>names[i]).join('、');
  const single=ordered(current),total=ordered(sum);
  const amounts=sum.map(format),last=current.map(format),prior=old.map(format);
  const keys=first?[single]:[single,...amounts,total];
  const demo=['本轮　'+single,...first?[]:[amounts.join('，'),'累计　'+total]];
  return {single,total,amounts,last,prior,round,first,keys,demo,
    tied:new Set(current).size!==3||new Set(sum).size!==3};
}
export function runningScoresDrawing(t:RunningScores,plan:ReturnType<typeof layout>){
  const {first}=scoreWork(t);
  plan.add('ready',tap(395,38),undefined,'只看这一次得分，按从高到低排队');
  if(first)return;
  for(let i=0;i<3;i++)plan.add('group',swipe([236,99+62*i],[608,99+62*i]),undefined,'把本轮成绩加到这组选手之前的总分上');
  plan.add('result',tap(638,40),undefined,'重新比较三组累计得分');
}
