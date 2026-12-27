/**
 * 三角尺共用题图的正交坐标。沿尺移动多少按画布长度记，换朝向也能恢复落笔位置。
 * 第一笔存尺位，随后每笔记该次位置与尺边。过点作图以对齐指定点为零，双线题以基线中点为零。
 */
import {along,between,beyond} from './book-math-straight.ts';
import type {SetSquare} from './book-math-set-square-source.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';
export type {SetSquare};
type Mode=SetSquare['mode'];
export const parallelMove=(mode:Mode)=>mode==='平行线'||mode==='两平行线';
export const doubleLines=(mode:Mode)=>mode==='两垂线'||mode==='两平行线'||mode==='同距';
export const traceLeg=(mode:Mode)=>parallelMove(mode)?2:3;
export const stepFrom=([x,y]:Point,[a,b]:Point,t:number):Point=>[x+t*a,y+t*b];
const project=([x,y]:Point,[a,b]:Point,[u,v]:Point)=>(x-a)*u+(y-b)*v;
export function fullLine(c:Point,axis:Point):[Point,Point]{
  const a=stepFrom(c,axis,-1),b=stepFrom(c,axis,1);
  return [beyond(b,c),beyond(a,c)];
}
export function squareModel(t:SetSquare) {
  const [a,b]=t.base, length=between(a,b),alongBase=parallelMove(t.mode);
  const u:Point=[(b[0]-a[0])/length,(b[1]-a[1])/length];
  const p=t.point??along(a,b,.5);
  const foot=stepFrom(a,u,project(p,a,u)),h=between(p,foot);
  const out:Point=[u[1],-u[0]];
  const v:Point=project(p,foot,out)<-1e-6?[-out[0],-out[1]]:out;
  const origin=alongBase?p:foot,axis=alongBase?v:u;
  const location=(offset:number)=>stepFrom(origin,axis,offset);
  const position=(q:Point)=>Math.round(project(q,origin,axis));
  const [left,right]=fullLine(origin,axis);
  const onBase=(q:Point)=>project(q,foot,u);
  const low=Math.ceil(Math.max(-360,position(left)+16,alongBase?-Infinity:onBase(a)));
  const high=Math.floor(Math.min(360,position(right)-16,alongBase?Infinity:onBase(b)));
  const clamp=(value:number)=>Math.max(low,Math.min(high,Math.round(value)));
  const snap=(value:number)=>clamp(!doubleLines(t.mode)&&Math.abs(value)<=10?0:value);
  const start=alongBase&&h>32?clamp(-h):clamp(low<=-78?low+8:high-8);
  const spots=doubleLines(t.mode)?[Math.max(low+6,-98),Math.min(high-6,98)]:[0];
  const examples=t.mode==='最短'?[start,0]:spots;
  const segment=(n:number,leg:number):[Point,Point]=>{
    const q=location(n);
    if(t.mode==='最短')return [p,q];
    if(t.mode==='同距'&&leg===3)return [stepFrom(q,v,h),q];
    return fullLine(q,leg===2?u:v);
  };
  return {p,u,v,foot,h,axis,low,high,location,position,clamp,snap,start,examples,segment};
}

export type SquareStroke={at:number;leg:number};
export function squareInk(value:number,rows:SquareStroke[]):Point[][] {
  return [[[value+401,1]],...rows.map(({at,leg}):Point[]=>[[at+401,leg]])];
}
export function readSquare(ink:Point[][]) {
  if(!ink.length||ink.length>7||ink.some((row,i)=>row.length!==1||!Number.isInteger(row[0][0])||
    Math.abs(row[0][0]-401)>360||(i===0?row[0][1]!==1:![2,3].includes(row[0][1]))))return;
  return {value:ink[0][0][0]-401,rows:ink.slice(1).map(([[x,leg]])=>({at:x-401,leg}))};
}
export function squareResult(mode:Mode) {
  return {垂线:'过点且垂直',平行线:'过点且平行',最短:'垂直线段',两垂线:'作两条不同的垂线',
    两平行线:'作两条不同的平行线',同距:'不同位置的垂直线段'}[mode];
}
export function setLineMark(mode:Mode,ink:Point[][]) {
  const rows=readSquare(ink)?.rows;
  if(!rows?.length)return;
  if(doubleLines(mode)){
    if(rows.length<2)return;
    if(rows.some(r=>r.leg!==traceLeg(mode)))return '尺边方向不同';
    if(mode==='两平行线'&&rows.some(r=>!r.at))return '和原线重合';
    if(new Set(rows.map(r=>r.at)).size<2)return '两次落笔重合';
  } else {
    const line=rows.at(-1)!;
    if(line.leg!==traceLeg(mode))return '另一条尺边';
    if(line.at!==0)return mode==='最短'?'斜着连接':'未过指定点';
  }
  return squareResult(mode);
}
export function squareRecord(mode:Mode,ink:Point[][]) {
  const state=readSquare(ink);
  if(!state?.rows.length)return state?'孩子移过尺，还没有画线。':'';
  return '孩子画了'+state.rows.length+'次。'+(doubleLines(mode)?'看不同位置的线。':'看最后一条。')+
    '只给老师的核对结果为「'+(setLineMark(mode,ink)??'还未画完')+'」。';
}
export function squareDemo(t:SetSquare) {
  return {
    垂线:['一边贴线，另一边经过指定点','沿经过点的尺边作垂线'],
    平行线:['保持方向不变，平移到指定点','沿原来贴线的那条尺边画'],
    最短:['从点到直线，垂直线段最短','这条线段的长度是点到直线的距离'],
    两垂线:['两条直线都垂直于同一条直线','这两条不同的直线互相平行'],
    两平行线:['两条直线都平行于同一条直线','这两条不同的直线互相平行'],
    同距:['两端都成直角','两条平行线间的垂直线段一样长'],
  }[t.mode];
}
export function setSquareDrawing(t:SetSquare,plan:ReturnType<typeof layout>) {
  const g=squareModel(t),pair=doubleLines(t.mode),dist=t.mode==='最短';
  const line=(a:Point,b:Point)=>between(a,b)<68?tap(...b):swipe(a,b);
  plan.add('ready',line(...t.base),undefined,'沿给出的直线确定尺的方向');
  plan.add('group',tap(...(t.point??g.location(g.start))),undefined,t.point?'指一指给出的点':'选择一个落笔位置');
  for(const [i,n] of g.examples.entries()){
    const p=g.location(n),from=g.location(i?g.examples[i-1]:g.start);
    if(!dist||i)plan.add('move',line(from,p),undefined,dist?'把线段的端点移到垂足':'保持尺的方向，移动到要画线的地方');
    const [a,b]=g.segment(n,traceLeg(t.mode)),clip=!dist&&t.mode!=='同距';
    plan.add('result',clip?line(along(a,b,.17),along(a,b,.83)):line(a,b),undefined,
      dist?'画一条线段比较长短':pair?'换个位置画线':'沿选好的尺边画线');
  }
}
