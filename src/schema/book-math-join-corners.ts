/** 从每个顶点的两条邻边求扇形的起止方向。拼角只变换位置和方向，保留每块的大小和来源。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,drag,type Point} from './book-lesson-story.ts';

export type JoinCorners=Extract<MathTool,{kind:'joinCorners'}>;
export const cornerShapes=['锐角三角形','直角三角形','钝角三角形','四边形'] as const;
const outlines:Record<JoinCorners['shape'],Point[]>={
  锐角三角形:[[65,260],[260,61],[375,260]],
  直角三角形:[[88,254],[88,65],[366,254]],
  钝角三角形:[[55,235],[170,107],[405,235]],
  四边形:[[62,66],[407,79],[291,264],[132,237]]
};
const tau=2*Math.PI;
export function joinWork(t:JoinCorners){
  const quad=t.shape==='四边形',ps=outlines[t.shape],n=ps.length;
  const target:Point=quad?[594,163]:[597,198],origin=quad?-Math.PI/2:Math.PI;
  const pieces=ps.map(([x,y],i)=>{
    const angle=([a,b]:Point)=>Math.atan2(b-y,a-x);
    const start=angle(ps[(i+1)%n]),end=angle(ps[(i+n-1)%n]);
    const sweep=(end-start+tau)%tau;
    return sweep<Math.PI?{start,sweep}:{start:end,sweep:tau-sweep};
  });
  const total=quad?360:180,kind=quad?'周角':'平角';
  const line=n+'个内角拼成一个'+kind+'，共'+total+'°';
  return {quad,ps,target,origin,pieces,total,kind,line};
}
export function joinCornersDrawing(t:JoinCorners,plan:ReturnType<typeof layout>){
  const {ps,target}=joinWork(t);
  plan.add('ready',tap(199,168),undefined,'先标出图形里的每一个内角');
  for(const point of ps)plan.add('move',drag(point,target),undefined,'把这一块的顶点接到同一点，边与边贴齐');
  plan.add('result',tap(...target),undefined,'沿着拼好的边看开口，判断拼成的是哪一种角');
}
