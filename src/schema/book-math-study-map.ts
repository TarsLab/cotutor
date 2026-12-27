/** 整理复习按话题铺开例子。范图的分支只用于启发，孩子在另一张空纸上自己排。 */
import { swipe,type Point } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export type StudyMap=Extract<MathTool,{kind:'studyMap'}>;
export const branchCenter=(i:number,n:number)=>(i+.5)*332/n+4;
export function studyMapDrawing(t:StudyMap,plan:LessonLayout){
  for(const [i,pair] of t.rows.entries()){
    const y=branchCenter(i,t.rows.length);
    plan.frames.push({phase:'group',action:swipe([330,y],[617,y]),note:pair.name+'和自己的例子'});
  }
}
// 词卡只占一行，中心要离边缘至少半张卡，手写笔尖可以到纸边。
export const wordWidth=(word:string)=>word.length*40+28;
export function mapPoint(x:number,y:number,word?:string):Point{
  const w=word?wordWidth(word)/2+2:0,h=word?34:0;
  return [Math.round(Math.max(w,Math.min(800-w,x))),Math.round(Math.max(h,Math.min(540-h,y)))];
}
