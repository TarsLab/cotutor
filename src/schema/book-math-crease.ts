/** 两次对折组成的折痕按原纸上的四等份表示。没有展开就再折，第二条折痕可能镜映到另一半。 */
import {tap,swipe} from './book-lesson-story.ts';
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';

export type Crease=Extract<MathTool,{kind:'crease'}>;
const ways=['左右对折','上下对折'];
export const foldWays=[ways,['保持折好','先展开'],ways];
export function creaseLines([first,open,next]:(string|undefined)[]) {
  const vertical:number[]=[],horizontal:number[]=[];
  if(first){
    const start=first===ways[0]?vertical:horizontal;
    start.push(2);
    if(open&&next){
      if(first!==next)(next===ways[0]?vertical:horizontal).push(2);
      else if(open===foldWays[1][0])start.push(1,3);
    }
  }
  return {vertical,horizontal};
}
export function creaseWork(t:Crease) {
  const parallel=t.paper==='长方形',routes:string[][]=[];
  for(const a of ways)for(const b of foldWays[1])for(const c of ways){
    const row=[a,b,c];
    const {vertical:v,horizontal:h}=creaseLines(row);
    if(parallel?v.length===3||h.length===3:v.length===1&&h.length===1)routes.push(row);
  }
  const keys=foldWays.map((_,i)=>routes.map(row=>row[i]));
  const demo=[routes[0].join('，'),parallel?'有3条互相平行的折痕':'有2条互相垂直的折痕'];
  return {parallel,keys,demo};
}
export function creaseDrawing(t:Crease,plan:ReturnType<typeof layout>) {
  const {parallel}=creaseWork(t),width=parallel?452:257,left=400-width/2;
  plan.add('ready',tap(left+15,165),undefined,'先看原纸的两条对边');
  plan.add('move',swipe([left,165],[800-left,165]),undefined,'左右对折一次');
  plan.add('move',parallel?swipe([400,165],[800-left,165]):swipe([465,54],[465,284]),undefined,'保持折好，再沿选定方向折一次');
  plan.add('result',tap(401,168),undefined,'展开，观察折痕的条数和方向');
}
