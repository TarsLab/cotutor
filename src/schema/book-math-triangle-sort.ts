/** 一幅图可以同时属于多个类别。给定特征时只连出必然结论，不能把某一种可能的画法当成共同性质。 */
import type {TriangleSortSpec} from './book-math-triangle-sort-source.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,drag,type Point} from './book-lesson-story.ts';
import {triangleInfo} from './book-math-triangle.ts';

export type TriangleSort=TriangleSortSpec;
export const angleClasses=['锐角三角形','直角三角形','钝角三角形'];
export const sideClasses=['等腰三角形','等边三角形'];
export const traits=['有一个直角，两条边相等','只有两个锐角，没有直角','三个角相等','没有直角和钝角'] as const;
const must=[[1,3],[2],[0,3,4],[0]];
export function triangleTags(t:TriangleSort){
  const {mode,shape}=t;
  const angles=mode==='按角';
  const choices=angles?angleClasses:mode==='按边'?[...sideClasses,'三边不等']:[...angleClasses,...sideClasses];
  const many=!angles;
  const example=shape==='正三角' || typeof shape!=='string';
  const ps:Point[]=typeof shape==='string'?[[0,100*Math.sqrt(3)],[200,100*Math.sqrt(3)],[100,0]]:shape;
  const info=triangleInfo(ps)!;
  const equal=shape==='正三角';
  const found=example?[info.kind,...(equal?sideClasses:info.isosceles?[sideClasses[0]]:mode==='按边'?['三边不等']:[])]:
    must[traits.indexOf(shape)].map(i=>choices[i]);
  const answers=choices.filter(s=>found.includes(s));
  const line=answers.join('、');
  const x=ps.map(p=>p[0]),y=ps.map(p=>p[1]),l=Math.min(...x),u=Math.min(...y);
  const w=Math.max(...x)-l,h=Math.max(...y)-u;
  const k=Math.min(340/w,215/h);
  const points=ps.map(([a,b]):Point=>[230+k*(a-l-w/2),170+k*(b-u-h/2)]);
  const at=(i:number)=>170+60*(i-(choices.length-1)/2);
  return {choices,answers,many,line,points,info,example,equal,at};
}
export function triangleSortDrawing(t:TriangleSort,plan:ReturnType<typeof layout>){
  const {choices,answers,example,at}=triangleTags(t);
  plan.add('ready',tap(228,166),undefined,example?'看图里的三个角和三条边，先认准分类要求':'读清条件，想一想一定能推出哪些类别');
  for(const s of answers)plan.add('move',drag([422,170],[543,at(choices.indexOf(s))]),undefined,'连出符合条件的一类');
  plan.add('result',tap(663,172),undefined,'再看有没有漏掉的类别');
}
