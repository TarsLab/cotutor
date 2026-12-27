/** 角分三种，边分等边、仅两边相等、三边不等。等边的三个角都为六十度，另外两类边长各能与三种角型组合。 */
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe} from './book-lesson-story.ts';
import {triangleTags,type TriangleSort} from './book-math-triangle-sort.ts';

export const triangleRows=['等腰三角形','等边三角形','锐角三角形','直角三角形','钝角三角形'] as const;
export const triangleColumns=['三条边都相等','只有两条边相等','一个角是直角','只有两个锐角','有三个锐角'];
export type TriangleCases={kind:'triangleCases';row:typeof triangleRows[number]};
const representatives:TriangleSort['shape'][]=['正三角',
  [[0,5],[6,5],[3,0]],[[0,3],[6,3],[3,0]],[[0,2],[6,2],[3,0]],
  [[0,5],[7,5],[2,0]],[[0,4],[6,4],[0,0]],[[0,2],[7,2],[2,0]]];
export function caseWork(t:TriangleCases){
  const examples=representatives.map(shape=>triangleTags({kind:'triangleSort',mode:'角和边',shape}))
    .filter(e=>e.answers.includes(t.row)).map(e=>{
      const right=e.info.kind==='直角三角形',acute=e.info.kind==='锐角三角形';
      const flags=[e.equal,!e.equal&&e.info.isosceles,right,!acute,acute];
      return {...e,flags};
    });
  const possible=triangleColumns.filter((_,i)=>examples.some(e=>e.flags[i]));
  const certain=triangleColumns.filter((_,i)=>examples.every(e=>e.flags[i]));
  const demo=possible.flatMap((_,i)=>i%2?[]:[possible.slice(i,i+2).join('、')]);
  return {examples,possible,certain,demo};
}
export function triangleCasesDrawing(t:TriangleCases,plan:ReturnType<typeof layout>){
  const {examples}=caseWork(t);
  plan.add('ready',tap(227,167),undefined,'读这一行的图形名称');
  for(const e of examples)plan.add('move',tap(224,169),undefined,'看一个例子，按边和角分别观察。'+e.info.kind);
  plan.add('result',swipe([598,61],[598,280]),undefined,'勾出在这些例子里出现过的特征，想想哪些每幅图都有');
}
