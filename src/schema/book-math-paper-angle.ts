/** 折叠用正方形区域的对角线作折痕。画周角单独保留方向和转过的量，终边不能说明转动的过程。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {PaperAngle} from './book-math-paper-angle-source.ts';
export type {PaperAngle};
type Mode=PaperAngle['mode'];
export const sheetCorners=['左下角','右下角','右上角','左上角'];
export const turnWays=['逆时针','顺时针'];
export type Construction={face:number;amount:number};
export function readConstruction(mode:Mode,ink:Point[][]){
  if(ink.length!==1||ink[0].length!==1)return;
  const [[x,y]]=ink[0],fold=mode==='折角';
  if(!Number.isInteger(x)||!Number.isInteger(y)||x<1||x>(fold?4:2)||y<0||y>(fold?5:360))return;
  return {face:x-1,amount:y};
}
export function constructionInk(face:number,amount:number):Point[][]{return [[[face+1,amount]]];}
export function creaseAngle(choice:number){
  return choice===1?135:45;
}
export function paperArcMark(mode:Mode,ink:Point[][]){
  const c=readConstruction(mode,ink);
  if(!c||mode==='折角'&&c.amount<2)return;
  return (mode==='折角'?creaseAngle(c.amount-2):c.amount)+'°';
}
export function describeArc(mode:Mode,ink:Point[][]){
  const c=readConstruction(mode,ink);
  if(!c)return '';
  if(mode==='整转')return turnWays[c.face]+'转了'+c.amount+'度。';
  return '从'+sheetCorners[c.face]+'对折，'+(c.amount<2?c.amount?'刚展开。':'两条边相贴。':
    '标出'+(c.amount-1)+'号角，实际是'+paperArcMark(mode,ink)+'。');
}
export const arcDemo=(mode:Mode)=>mode==='折角'?['90°÷2＝45°','180°−45°＝135°']:['4×90°＝360°','转一整圈，起始边和终边重合。'];
export function paperAngleDrawing(t:PaperAngle,plan:ReturnType<typeof layout>){
  if(t.mode==='折角'){
    plan.add('ready',tap(162,285),undefined,'选定一个直角');
    plan.add('move',swipe([162,55],[392,285]),undefined,'把短边折到长边上');
    plan.add('move',swipe([392,285],[162,55]),undefined,'打开看折痕');
    plan.add('group',tap(304,89),undefined,'找一个四十五度的角');
    plan.add('result',tap(442,125),undefined,'标出同一顶点旁边的角');
  }else{
    plan.add('ready',tap(400,170),undefined,'固定顶点，留下起始边');
    plan.add('turn',swipe([525,170],[400,45]),undefined,'先扫过一个直角');
    plan.add('turn',swipe([400,45],[275,170]),undefined,'转过半圈');
    plan.add('turn',swipe([275,170],[400,295]),undefined,'继续向同一方向转');
    plan.add('turn',swipe([400,295],[525,170]),undefined,'完整画出一周');
  }
}
