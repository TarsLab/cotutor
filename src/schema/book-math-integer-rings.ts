/**
 * 逐个选整数，原笔一笔一个数，按数值排序回显。首尾也能选，方便孩子自己判断开区间。
 * 核对摘要中“～”只用于连续的一串，去掉中间任意一个数都会分开记。
 */
import { drag,swipe,tap,type Point } from './book-lesson-story.ts';
import type { MathTool,MathBlank } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';

export type IntegerRings=Extract<MathTool,{kind:'integerRings'}>;
export type Integers=Extract<MathBlank,{kind:'integers'}>;
export type Span={lo:number;hi:number};
export const optionsIn=({lo,hi}:Span)=>Array.from({length:hi-lo+1},(_,i)=>lo+i);
export const inside=(s:Span)=>optionsIn(s).slice(1,-1);
export function readRing(s:Span,ink:Point[][]){
  const found=new Set<number>();
  for(const row of ink){
    if(row.length!==1)return;
    const [n,y]=row[0];
    if(y!==0||!Number.isInteger(n)||n<s.lo||n>s.hi||found.has(n))return;
    found.add(n);
  }
  return [...found].sort((a,b)=>a-b);
}
export function toggleInteger(s:Span,ink:Point[][],n:number):Point[][]{
  const ns=readRing(s,ink)??[];
  if(!optionsIn(s).includes(n))return ink;
  return (ns.includes(n)?ns.filter(k=>k!==n):[...ns,n]).map(v=>[[v,0]]);
}
export function integerSummary(ns:number[]){
  const runs:string[]=[];
  for(let i=0;i<ns.length;i++){
    const first=ns[i];
    while(i<ns.length-1&&ns[i+1]===ns[i]+1)i++;
    runs.push(first===ns[i]?String(first):first+'～'+ns[i]);
  }
  return runs.join('、')||undefined;
}
export const integerMark=(s:Span,ink:Point[][])=>integerSummary(readRing(s,ink)??[]);
/** 19个数排成6、7、6，顶底两行短一点才能落在纸上的椭圆内。 */
export function integerRows(ns:number[]){
  const n=ns.length;
  if(n<=7)return n?[ns]:[];
  if(n<=14)return [ns.slice(0,Math.ceil(n/2)),ns.slice(Math.ceil(n/2))];
  const first=Math.floor(n/3),last=n-Math.round(n/3);
  return [ns.slice(0,first),ns.slice(first,last),ns.slice(last)];
}
export const ringZones=(a:number[],b:number[])=>[
  a.filter(n=>!b.includes(n)),a.filter(n=>b.includes(n)),b.filter(n=>!a.includes(n)),
];
export function integerRingsDrawing(t:IntegerRings,plan:LessonLayout){
  const moves=t.other?[
    [tap(200,36),'看第一个圈的范围'],[tap(600,36),'看第二个圈的范围'],
    [drag([600,168],[463,168]),'把两个圈移到一起'],[tap(400,173),'数两个圈里都有的整数'],
  ] as const:[
    [tap(219,50),'想一想最小能填几'],[tap(581,50),'再看最大能填几'],[swipe([132,178],[668,178]),'从小到大逐个填入'],
  ] as const;
  for(const [action,note] of moves)plan.frames.push({phase:action.gesture==='tap'?'ready':'move',action,note});
}
