/** 在凸多边形中，边界次序交错的两条对角线才会相交。能剖成三角形的画法都接受，不限制起点。 */
import type {MathTool,MathBlank} from './book-math-lesson.ts';
import type {Point} from './book-lesson-story.ts';
import {tap,drag} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';

export type PolygonFan=Extract<MathTool,{kind:'polygonFan'}>;
export type Diagonals=Extract<MathBlank,{kind:'diagonals'}>;
type Edge=[number,number];
export function fanPoints(t:PolygonFan):Point[]{
  if(t.shape==='梯形')return [[155,58],[645,58],[517,292],[242,292]];
  if(t.shape==='四边形')return [[142,275],[270,62],[608,70],[660,225]];
  if(t.sides===5)return [[241,110],[387,42],[573,119],[489,289],[291,297]];
  const start=t.sides%2===0?Math.PI:Math.PI*(1.5-2*Math.floor(t.sides/4)/t.sides);
  return Array.from({length:t.sides},(_,i)=>[400+125*Math.cos(start+2*Math.PI*i/t.sides),
    170+125*Math.sin(start+2*Math.PI*i/t.sides)]);
}
export function fanWork(t:PolygonFan){
  const count=t.sides-2,total=count*180;
  const sample=Array.from({length:count-1},(_,i):Edge=>[0,i+2]);
  const keys=['分成'+count+'个三角形',...t.asks.map(a=>String(a==='边数'?t.sides:a==='个数'?count:total))];
  const demo=[t.sides+'条边，分成'+count+'个三角形','180°×'+count+'＝'+total+'°'];
  return {count,total,sample,keys,demo};
}
export const diagonalInk=(lines:Edge[]):Point[][]=>lines.map(([a,b])=>[[a+1,0],[b+1,0]]);
export function readDiagonals(sides:number,ink:Point[][]){
  if(ink.length>sides*(sides-1)/2)return;
  const lines:Edge[]=[];
  for(const stroke of ink){
    if(stroke.length!==2||stroke.some(([x,y])=>y!==0||!Number.isInteger(x)||x<1||x>sides))return;
    const [a,b]=stroke.map(([x])=>x-1).sort((x,y)=>x-y);
    if(a===b||lines.some(([u,v])=>a===u&&b===v))return;
    lines.push([a,b]);
  }
  return lines;
}
export function diagonalsMark({sides}:Pick<Diagonals,'sides'>,ink:Point[][]){
  const edges=readDiagonals(sides,ink);
  if(!edges?.length)return;
  if(edges.some(([a,b])=>b-a===1||b-a===sides-1))return '重复了外框';
  if(edges.some(([a,b])=>edges.some(([c,d])=>a<c&&c<b&&b<d)))return '内部有交点';
  return edges.length===sides-3?'分成'+(sides-2)+'个三角形':'还有区域不是三角形';
}
export function describeDiagonals(b:Diagonals,ink:Point[][]){
  const list=readDiagonals(b.sides,ink);
  if(!list?.length)return '尚未连接顶点。';
  return list.map(([i,j])=>'ABCDEFGH'[i]+'到'+'ABCDEFGH'[j]).join('、')+'，'+diagonalsMark(b,ink)+'。';
}
export function polygonFanDrawing(t:PolygonFan,plan:ReturnType<typeof layout>){
  const ps=fanPoints(t);
  plan.add('ready',tap(...ps[0]),undefined,'数一数边，先选定一个顶点');
  for(const [a,b]of fanWork(t).sample)plan.add('move',drag(ps[a],ps[b]),undefined,'连接不相邻的顶点，不能穿过已画的对角线');
  plan.add('group',tap(401,167),undefined,'数画出的三角形，观察原来的内角怎样被分开');
  plan.add('result',tap(631,210),undefined,'把所有三角形的内角和加起来');
}
