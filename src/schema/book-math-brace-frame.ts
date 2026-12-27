/** 比较活动接头的框架。底边固定，侧边绕端点转，装好定长的斜撑后对角线也被固定。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,drag,type Point} from './book-lesson-story.ts';
export type BraceFrame=Extract<MathTool,{kind:'braceFrame'}>;
export function frameVertices(x:number,pull:number,brace:boolean,triangle=false):Point[]{
  const length=169,w=length/2,theta=brace?0:.62*pull;
  const low:Point=[x-w,257],high:Point=[x+w,257];
  if(triangle)return [low,high,[x,257-length*Math.sqrt(3)/2]];
  const dx=length*Math.sin(theta),y=257-length*Math.cos(theta);
  return [low,high,[x+w+dx,y],[x-w+dx,y]];
}
export function frameState(t:BraceFrame,pull:number,brace=false){
  const fence=t.mode==='围栏';
  return {left:frameVertices(195,pull,false,!fence),right:frameVertices(580,pull,fence||brace)};
}
export function frameAnswer(t:BraceFrame){
  return t.mode==='围栏'?{choices:['左边','右边'],key:'右边',line:'右边有三角形支撑'}:
    {choices:['三角形','四边形'],key:'三角形',line:'三角形具有稳定性'};
}
export function braceFrameDrawing(t:BraceFrame,plan:ReturnType<typeof layout>){
  const fence=t.mode==='围栏',x=fence?195:580;
  plan.add('ready',tap(199,253),undefined,'底边固定，棒的长度都不变，接头可以转动');
  plan.add('move',drag([x,88],[x+98,119]),undefined,'向一侧拉动，比较两个框架的形状');
  plan.add('move',drag([x+98,119],[x,88]),undefined,'推回原位，观察两边有没有变化');
  plan.add('group',drag([496,257],[665,88]),undefined,fence?'沿斜撑找出三角形':'加一根固定长度的斜撑');
  plan.add('result',drag([x,88],[x+98,119]),undefined,'再次尝试拉动，找出起作用的三角形');
}
