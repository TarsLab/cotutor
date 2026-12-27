/**
 * 图中量周长用毫米坐标。量单边时每次从零开始，移取一周时接在上一段终点。
 * 线段旋转和平移不改变开度。图形、刻度尺和答卷的比例随屏幕一起缩放。
 */
import { tap,drag,type Point } from './book-lesson-story.ts';
import { along,between } from './book-math-straight.ts';
import type { Span } from './book-math-compass.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import type { MathTool } from './book-math-lesson.ts';

export type Perimeter=Extract<MathTool,{kind:'perimeter'}>;
export const edgeSizes=(ps:Point[])=>ps.map((p,i)=>between(p,ps[(i+1)%ps.length]));
export const loopLength=(ps:Point[])=>edgeSizes(ps).reduce((a,b)=>a+b,0);
export const isReading=(t:Perimeter)=>t.mode==='量边'||t.mode==='周长'||t.mode==='量面积';
export const edgeColor=(i:number)=>['#126ca4','#b84920','#027266','#8a4aa4','#88531b'][i%5];
export const middle=([a,b]:Span)=>along(a,b,.5);
type Leg={from:Span;to:Span;index:number;side:number};
export function transport({from,to}:Leg,progress:number):Span{
  let a=Math.atan2(from[1][1]-from[0][1],from[1][0]-from[0][0]);
  if(a>Math.PI/2)a-=Math.PI;
  if(a< -Math.PI/2)a+=Math.PI;
  a*=1-progress;
  const r=between(...from)/2,dx=r*Math.cos(a),dy=r*Math.sin(a);
  const [x,y]=along(middle(from),middle(to),progress);
  return [[x-dx,y-dy],[x+dx,y+dy]];
}
function centre(ps:Point[],k:number){
  const a=ps.map(p=>p[k]);return (Math.min(...a)+Math.max(...a))/2;
}
export function perimeterPlot(t:Perimeter){
  const measure=isReading(t),scale=66/t.limit,legs:Leg[]=[];
  const pieces=t.other?[t.points,t.other]:[t.points];
  const paths=pieces.map((ps,index)=>{
    const x=centre(ps,0),y=centre(ps,1);
    const row=ps.map(([u,v]):Point=>[(t.other?index?598:202:400)+(u-x)*scale,(t.other?102:115)+(v-y)*scale]);
    let x0=70;
    row.forEach((p,i)=>{
      if(t.mode==='量面积'&&i>1)return;
      const next=row[(i+1)%row.length];
      const x1=x0+between(p,next), h=t.other?index===0?220:288:243;
      legs.push({index,side:i,from:[p,next],to:[[x0,h],[x1,h]]});
      x0=measure?70:x1;
    });
    return row;
  });
  return {paths,legs,scale};
}
export function perimeterDrawing(t:Perimeter,plan:LessonLayout) {
  const {legs}=perimeterPlot(t);
  plan.frames.push({phase:'ready',action:tap(...legs[0].from[0]),note:'标记第一条边的起点'});
  for(const leg of legs)plan.frames.push({phase:'move',action:drag(middle(leg.from),middle(leg.to)),
    note:isReading(t)?'零刻度对着一端，量第'+(leg.side+1)+'条边':'保持开度，把这一段接到直线上'});
  plan.frames.push({phase:'ready',action:tap(...legs.at(-1)!.to[1]),note:t.mode==='量面积'?'用长乘宽，写出面积单位':isReading(t)?'核对各段长度再相加':'检查是否首尾相接，既没有空隙也没有重复'});
}
