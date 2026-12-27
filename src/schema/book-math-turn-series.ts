/**
 * 找旋转规律。跟学中的指尖和图形围绕同一点转，题面只保存前三个朝向。
 * 钟面的角度从十二时起顺时针量，图形以各自未旋转时为零度。
 */
import type { MathTool } from './book-math-lesson.ts';
import { tap, drag, type Point } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export type TurnSeries = Extract<MathTool,{kind:'turnSeries'}>;
export const positiveTurn=(a:number)=>(a%360+360)%360;
export const handEnd=(a:number,r:number,c:Point=[400,170]):Point=>
  [c[0]+r*Math.sin(a*Math.PI/180), c[1]-r*Math.cos(a*Math.PI/180)];
export function turnAngle(t:TurnSeries,step:number,fraction:number) {
  const [a,b]=t.given, delta=positiveTurn(b-a);
  const turns=step>0 ? Math.min(3,step-1+fraction) : 0;
  return a+turns*(delta>180?delta-360:delta);
}
// 跟住三角形的直角、圆内涂色区域的中部或钟面短针的尖端。
export function turnFocus(t:TurnSeries,angle:number,c?:Point):Point {
  if (t.item==='triangle') return handEnd(angle+225,102,c);
  if (t.item==='quarter') return handEnd(angle-45,80,c);
  return handEnd(angle,92,c);
}
export function turnDrawing(t:TurnSeries,plan:LessonLayout) {
  plan.frames.push({phase:'ready',action:tap(400,170),note:'找准中心和起点'});
  for(let step=1;step<=3;step++) {
    const on=(f:number)=>turnFocus(t,turnAngle(t,step,f));
    plan.frames.push({phase:'move',action:drag(on(0),on(1)),note:'沿同一方向转过相同的角度'});
  }
}
