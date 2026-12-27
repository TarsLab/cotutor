/**
 * 整张长方形沿两组刻度分块。画纸一笔是一整条分界线，存原尺寸，允许倒着画。
 * 按实际形成的行列和间距读图，不假定先画横线，也不把任意八块都当等分。
 */
import type { MathTool, MathBlank } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { drag, tap, type Point } from './book-lesson-story.ts';
export type Partition=Extract<MathTool,{kind:'partition'}>;
export type Dividers=Extract<MathBlank,{kind:'dividers'}>;
type Sheet={width:number;height:number};
export type CutLine=[Point,Point];

export function cutLines({width:w,height:h}:Sheet):CutLine[]{
  return [...Array.from({length:w-1},(_,i):CutLine=>[[i+1,0],[i+1,h]]),
    ...Array.from({length:h-1},(_,i):CutLine=>[[0,i+1],[w,i+1]])];
}
export function readDividers(b:Sheet,ink:Point[][]){
  const cutters=cutLines(b), ids=new Set<number>();
  if(ink.length>cutters.length)return;
  for(const row of ink){
    if(row.length!==2)return;
    const [p,q]=row;
    const k=cutters.findIndex(([a,z])=>a.join()===p.join()&&z.join()===q.join()||a.join()===q.join()&&z.join()===p.join());
    if(k<0 || ids.has(k))return;
    ids.add(k);
  }
  return [...ids];
}
export function dividerMark(b:Dividers,ink:Point[][]){
  const ids=readDividers(b,ink);
  if(!ids?.length)return;
  const xs=[0,b.width],ys=[0,b.height];
  for(const k of ids)if(k<b.width-1)xs.push(k+1);else ys.push(k-b.width+2);
  const gaps=(ps:number[])=>ps.sort((a,c)=>a-c).slice(1).map((p,i)=>p-ps[i]);
  const x=gaps(xs),y=gaps(ys);
  return x.length+'列'+y.length+'行，'+(x.every(n=>n===x[0])&&y.every(n=>n===y[0])?
    '每块'+x[0]+'×'+y[0]:'大小不同');
}
export function sheetPlot({width,height}:Sheet) {
  const unit=Math.min(570/width,228/height);
  const at=([x,y]:Point):Point=>[400+(x-width/2)*unit,170+(y-height/2)*unit];
  return {at,unit};
}
export function partitionCuts(t:Partition){
  const columns=t.width/t.length,rows=t.pieces/columns,short=t.height/rows;
  return {columns,rows,short,lines:cutLines(t).filter(([[x,y]])=>x?x%t.length===0:y%short===0)};
}
export function partitionDrawing(t:Partition,plan:LessonLayout){
  const {at}=sheetPlot(t);
  plan.frames.push({phase:'ready',action:tap(...at([t.width/2,0])),note:'统一单位，把整张的长和宽标到刻度上'});
  for(const [a,b] of partitionCuts(t).lines)plan.frames.push({phase:'move',action:drag(at(a),at(b)),
    note:a[0]?'沿长边量出一段，画到对边':'按行数平分宽，画到对边'});
  plan.frames.push({phase:'group',action:tap(...at([t.length/2,partitionCuts(t).short/2])),note:'查每块的尺寸和总块数'});
}
