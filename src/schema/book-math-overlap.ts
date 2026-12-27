/** 接竹竿按十分之一米计算，叠长方形按平方厘米计算。两种模型都只减去重复算的一份。 */
import { tap,drag,swipe } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export type Overlap=Extract<MathTool,{kind:'overlap'}>;
export const overlapFields=['先合计','重叠','合并后','水下'] as const;
export type OverlapField=typeof overlapFields[number];
export function overlapNumbers(t:Overlap){
  if(t.mode==='叠角'){
    const sum=t.length*t.width*2,common=t.width*t.width;
    return {'先合计':sum,'重叠':common,'合并后':sum-common,'水下':undefined};
  }
  const sum=t.left+t.right,total=sum-t.overlap;
  return {'先合计':sum,'重叠':t.overlap,'合并后':total,'水下':t.mode==='探深'?total-t.above:undefined};
}
export const rodLabel=(n:number)=>Math.floor(n/10)+'.'+n%10;
export function rodShape(t:Exclude<Overlap,{mode:'叠角'}>){
  const unit=660/(t.left+t.right),base=56;
  const start=base+t.left*unit+28,end=base+(t.left-t.overlap)*unit;
  return {unit,base,start,end,left:t.left*unit,right:t.right*unit,common:t.overlap*unit};
}
export function overlapActions(t:Overlap){
  if(t.mode==='叠角')return [
    [tap(150,145),'看长和宽'],[drag([533,254],[150,254]),'对齐左下角'],[tap(150,254),'找重叠的正方形'],[tap(483,116),'只扣一次'],
  ] as const;
  const p=rodShape(t),m=p.end+p.common/2;
  return t.mode==='探深'?[
    [tap(m,157),'看接好的全长'],[drag([p.end+p.right-14,157],[514,293]),'竖起探水'],[tap(514,212),'分清水上水下'],
  ] as const:[
    [swipe([p.base,152],[p.base+p.left,152]),'对照两段'],[drag([p.start+22,152],[p.end+22,152]),'接起来'],
    [tap(m,152),'看重叠段'],[swipe([p.base,258],[p.end+p.right,258]),'从头到尾量一次'],
  ] as const;
}
export function overlapDrawing(t:Overlap,plan:LessonLayout){
  for(const [i,[action,note]] of overlapActions(t).entries()){
    plan.frames.push({phase:i===0?'ready':action.gesture==='tap'?'group':'move',action,note});
  }
}
