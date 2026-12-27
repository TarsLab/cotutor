/** 按内角和与底角相等的关系求三个角，再以一条边为基准定出顶点。图的朝向不影响判断。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,type Point} from './book-lesson-story.ts';
export type TriangleAngles=Extract<MathTool,{kind:'triangleAngles'}>;

export function angleWork(t:TriangleAngles){
  const {a=60,b=60,mode,place}=t;
  const pair=mode==='两角',base=mode==='顶角'?(180-a)/2:a;
  const missing=180-a-b;
  const angles=!pair?[base,base,180-2*base]:place==='左上'?[missing,b,a]:
    place==='右下'?[a,missing,b]:[a,b,missing];
  const unknown=place==='左上'?0:place==='右下'?1:mode==='顶角'?0:2;
  const given=angles.map((_,i)=>pair?i!==unknown:mode==='底角'?i===0:mode==='顶角'&&i===2);
  const line=mode==='等边'?'180°÷3＝60°':mode==='顶角'?'(180°−'+a+'°)÷2＝'+base+'°':
    mode==='底角'?'180°−'+a+'°×2＝'+angles[2]+'°':'180°−'+a+'°−'+b+'°＝'+missing+'°';
  const demo=[line,angles.join('°＋')+'°＝180°'];
  const answers=t.all?angles:[angles[unknown]];
  const rad=angles.map(x=>x*Math.PI/180);
  const u=Math.sin(rad[1])/Math.sin(rad[2]);
  const dx=u*Math.cos(rad[0]),dy=u*Math.sin(rad[0]);
  const l=Math.min(0,dx),r=Math.max(1,dx),scale=Math.min(500/(r-l),175/dy);
  const start=400-(r+l)*scale/2,flip=place==='左上',dir=flip?1:-1;
  const y=157-dir*dy*scale/2;
  const ps:Point[]=[[start,y],[start+scale,y],[start+dx*scale,y+dir*dy*scale]];
  return {angles,ps,given,line,demo,answers,unknown,dir};
}
export function triangleAnglesDrawing(t:TriangleAngles,plan:ReturnType<typeof layout>){
  const {ps,unknown}=angleWork(t);
  plan.add('ready',tap(400,156),undefined,'根据已知条件在图上找角');
  plan.add('count',tap(...ps[unknown]),undefined,'看看几个角相等，想想已有的角占了多少度');
  plan.add('result',tap(400,303),undefined,'用内角和求出未知角，合起来再验算');
}
