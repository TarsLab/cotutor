/** 单循环的比赛与多边形的对角线均无方向，区别只在能否连接相邻两点。每一对只计一次。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type PairGraph=Extract<MathTool,{kind:'pairGraph'}>;
export const pairTasks=['单循环','同一顶点','全部对角线'] as const;
export type Segment=[number,number];
export function eligible(t:PairGraph,n:number,x:number,y:number){
  if(x===y||Math.min(x,y)<0||Math.max(x,y)>=n)return false;
  return t.task==='单循环'||Math.abs(x-y)>1&&Math.abs(x-y)!==n-1;
}
export function graphPairs(t:PairGraph,n:number,start?:number){
  const list:Segment[]=[];
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    if((start===undefined||start===i||start===j)&&eligible(t,n,i,j))list.push([i,j]);
  }
  return list;
}
export const pairKey=([x,y]:Segment)=>Math.min(x,y)*20+Math.max(x,y);
export function graphAnswer(t:PairGraph){
  if(t.task==='单循环')return {keys:[String(graphPairs(t,10).length),'a(a−1)÷2'],demo:['10×9÷2=45（场）','a支队共a(a−1)÷2场']};
  if(t.task==='同一顶点')return {keys:[...[6,7,8].map(n=>String(graphPairs(t,n,0).length)),'n−3'],demo:['六、七、八边形为3、4、5条','n边形从一点画n−3条']};
  return {keys:['n(n−3)÷2'],demo:['每个顶点能画n−3条','两端各数一次，共n(n−3)÷2条']};
}
export function pairGraphDrawing(_t:PairGraph,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(400,45),undefined,'从一个点出发');
  plan.add('move',swipe([400,45],[400,275]),undefined,'找出能和它相连的所有点');
  plan.add('group',tap(512,100),undefined,'另选一个起点，找两次都数到的线段');
  plan.add('result',tap(396,170),undefined,'先数一个点，再看有几个端点');
}
