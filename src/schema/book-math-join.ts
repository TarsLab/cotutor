/**
 * 两块纸分开和拼合时，公共边的位置决定它属于哪一圈。
 * 风车式拼图同样把一长一宽合看成外框的一边，方形小路还能反求内框边长。
 */
import { drag,swipe,tap } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import type { MathTool } from './book-math-lesson.ts';
export type JoinTool=Extract<MathTool,{kind:'joinShapes'}>;
export function joinActions(t:JoinTool){
  switch(t.mode){
    case '曲线分纸':return [
      [tap(306,220),'看第一块'],[tap(498,125),'看第二块'],[drag([464,135],[534,100]),'分开'],
    ] as const;
    case '贴边拼合':return [
      [tap(584,235),'找相同的边'],[drag([584,235],[459,235]),'沿边拼合'],[tap(408,235),'看接缝'],[tap(302,54),'看外边'],
    ] as const;
    case '围外框':return [
      [swipe([110,40],[370,40]),'看一条边'],[tap(190,84),'看两条邻边'],[drag([282,84],[605,157]),'取出一块'],[tap(526,165),'沿边走一周'],
    ] as const;
    case '方形小路':return [
      [tap(242,64),'分成四条'],[drag([266,66],[605,157]),'取出一条'],[tap(683,157),'看一个角'],[tap(242,168),'看内框'],
    ] as const;
  }
}
export function joinShapesDrawing(t:JoinTool,plan:LessonLayout){
  for(const [i,[action,note]] of joinActions(t).entries())
    plan.frames.push({phase:i===0?'ready':action.gesture==='tap'?'group':'move',action,note});
}
