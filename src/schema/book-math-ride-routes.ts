/** 两段路必须经过同一中间点。按题给的路长比较，不能用弧线的外观或屏幕像素算距离。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';
import {columnWork} from './book-math-decimal-column.ts';
export type RideRoutes=Extract<MathTool,{kind:'rideRoutes'}>;
export const rideStops:Point[]=[[65,169],[338,169],[730,169]];
export function routeCurve(side:number,i:number){
  const start=rideStops[side],end=rideStops[side+1];
  const h=i===0?-90:i===side+1?90:0;
  const mid=(start[0]+end[0])/2,y=start[1]+h;
  return {start,end,mid,y,path:'M'+start+'Q'+mid+' '+(start[1]+h*2)+' '+end};
}
export function routeWork(t:RideRoutes){
  const all=t.first.flatMap((a,i)=>t.second.map((b,j)=>{
    const total=columnWork({values:[a,b],sign:'+'}).result;
    return {i,j,a,b,total,keys:[a,b,total]};
  }));
  const best=all.reduce((p,q)=>Number(p.total)<Number(q.total)?p:q);
  const rows=t.shortest?[best]:all;
  const sample=rows[0];
  return {all,best,rows,sample,demo:[sample.a+'+'+sample.b+'＝'+sample.total+'千米']};
}
export function rideRoutesDrawing(t:RideRoutes,plan:ReturnType<typeof layout>){
  const {sample}=routeWork(t);
  for(const [side,i] of [sample.i,sample.j].entries()){
    const {mid,y}=routeCurve(side,i);
    plan.add('move',swipe([mid-73,y],[mid+73,y]),undefined,side?'从学校再选一条路到公园':'先从家里选一条路到学校');
  }
  plan.add('result',tap(338,169),undefined,'在学校把两段接起来，将两段标注的千米数相加');
}
