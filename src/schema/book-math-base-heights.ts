/** 在同一图形上改选底。垂足按投影计算，锐角、直角和钝角的图沿用相同规则。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {MathTool} from './book-math-lesson.ts';
import {decimalSteps} from './book-math-decimal-expression.ts';
export type BaseHeights=Extract<MathTool,{kind:'baseHeights'}>;
export const baseShapes=['锐角三角形','直角三角形','钝角三角形','平行四边形'] as const;
export function baseWork(t:BaseHeights){
  if(t.name!=='平行四边形'){
    if(t.high||t.other||t.half)return;
    return {demo:['3组底和高','每组的底×对应的高÷2都相等'],keys:['3','相等']};
  }
  if(!t.high||!t.other||!t.half)return;
  const b=decimalSteps(t.half+'×2÷'+t.high)?.rows.at(-1)?.value;
  const d=decimalSteps(t.half+'×2÷'+t.other)?.rows.at(-1)?.value;
  if(!b||!d||+d<+t.high||+b<+t.other||+b/+d>2||+d/+b>2||+t.high/+d<.5)return;
  const perimeter=decimalSteps('('+b+'+'+d+')×2')?.rows.at(-1)?.value;
  if(!perimeter)return;
  return {demo:[t.half+'×2÷'+t.high+'='+b+'（米）',t.half+'×2÷'+t.other+'='+d+'（米）',
    '('+b+'+'+d+')×2='+perimeter+'（米）'],keys:[b,d,perimeter]};
}
export function basePlan(t:BaseHeights){
  const para=t.name==='平行四边形';
  const [base,second]=para?baseWork(t)!.keys.map(Number):[8,0];
  const h=para?Number(t.high):4;
  const u=para?-Math.sqrt(Math.max(0,second*second-h*h)):t.name==='直角三角形'?0:t.name==='锐角三角形'?3:-2;
  const ps:Point[]=para?[[0,0],[base,0],[base+u,h],[u,h]]:[[0,0],[base,0],[u,h]];
  const pairs=para?[[0,1,2],[0,3,2]]:[[0,1,2],[1,2,0],[2,0,1]];
  const heights=pairs.map(([i,j,k])=>{
    const [x,y]=ps[i],[r,s]=ps[j],[a,b]=ps[k];
    const v=r-x,w=s-y;
    const ratio=((a-x)*v+(b-y)*w)/(v*v+w*w);
    const foot:Point=[x+ratio*v,y+ratio*w];
    return {i,j,k,ratio,foot,label:'ABCD'[i]+'ABCD'[j]};
  });
  return {ps,heights};
}
export function baseHeightsDrawing(t:BaseHeights,plan:ReturnType<typeof layout>){
  const para=t.name==='平行四边形';
  plan.add('ready',tap(291,190),undefined,para?'对角线把图分为两份':'先选一条边');
  plan.add('group',swipe([195,232],[510,232]),undefined,'沿着底找直角');
  plan.add('move',tap(422,117),undefined,'换一条边作底');
  plan.add('result',tap(238,109),undefined,para?'两条邻边都要算两次':'再看第三组底和高');
}
