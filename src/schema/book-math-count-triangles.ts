/** 以公共顶点为起点，每个三角形恰好对应对边上一段连续的线段。按长度再按起点枚举，合并相邻小块也不会漏。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';
import {along} from './book-math-straight.ts';
export type CountTriangles=Extract<MathTool,{kind:'countTriangles'}>;
export function countFan(t:CountTriangles){
  const n=t.parts,from:Point=[69,261];
  const pts=Array.from({length:n+1},(_,i)=>along([238,45],[453,261],i/n));
  const groups=Array.from({length:n},(_,g)=>Array.from({length:n-g},(_,i):Point=>[i,i+g+1]));
  const pairs=groups.flat(),counts=groups.map(g=>g.length);
  const line=(n===1?'':counts.join('＋')+'＝')+pairs.length+'个三角形';
  return {from,pts,groups,pairs,counts,line};
}
export function countTrianglesDrawing(t:CountTriangles,plan:ReturnType<typeof layout>){
  const {from,pts,pairs}=countFan(t);
  plan.add('ready',tap(...from),undefined,'先固定公共顶点，按顺序给对边上的点编号');
  for(const [a,b] of pairs)plan.add('count',swipe(pts[a],pts[b]),undefined,'看选中的两点和公共顶点围成哪个三角形');
  plan.add('result',tap(646,162),undefined,'把每一类的个数加起来');
}
