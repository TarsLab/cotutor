/**
 * 跟学和独立作图共用同一把半圆量角器。方向从水平向右逆时针算，内圈从右读，外圈从左读。
 * 原笔记下孩子所点的绝对方向和是否连边。换屏重排后仍能区分画在给定射线哪一侧。
 */
import type { MathBlank, MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import { polar } from './book-math-angle.ts';

export type Protractor = Extract<MathTool,{kind:'protractor'}>;
export type Ray = Extract<MathBlank,{kind:'ray'}>;
type Ink = Point[][];
export const degrees = (n:number) => ((n%360)+360)%360;
export const bearing = (c:Point,p:Point) => degrees(Math.round(180*Math.atan2(c[1]-p[1],p[0]-c[0])/Math.PI));
export const sense = (t:Protractor) => t.clockwise ? -1 : 1;
// 尺面从内圈零刻度开始，逆时针数 180°。顺时针时起边对齐外圈零刻度。
export const rayBase = (start:number,clockwise:boolean) => degrees(start-(clockwise?180:0));
export const onRayScale = (base:number,direction:number) =>
  Number.isInteger(direction) && direction>=0 && direction<360 && degrees(direction-base)<=180;
export const baseline = (t:Protractor) => t.start-(t.clockwise?180:0);
export const toward = (t:Protractor,n=t.opening) => degrees(t.start+sense(t)*n);
export function rayInk(direction:number,joined:boolean):Ink {
  return [[[direction+1,joined?51:50]]];
}
export function readRay(ink:Ink) {
  if(ink.length!==1 || ink[0].length!==1) return;
  const [x,y]=ink[0][0];
  if(!Number.isInteger(x) || x<1 || x>360 || y!==50 && y!==51) return;
  return { direction:x-1, joined:y===51 };
}
export function rayMark(b:Ray,ink:Ink) {
  const line=readRay(ink);
  if(!line?.joined) return;
  const n=degrees(line.direction-b.start);
  if(n===0 || n===180) return n+'°';
  return (n>180?'顺时针':'逆时针')+Math.min(n,360-n)+'°';
}
export function angleClass(n:number) {
  return n===360?'周角':n>180?'超过平角':n===180?'平角':n>90?'钝角':n===90?'直角':'锐角';
}
export function protractorDemo(t:Protractor){
  if(t.opening>180 && t.opening<360) return '360°−'+(360-t.opening)+'°='+t.opening+'°';
  return t.mode==='转角' ? angleClass(t.opening)+'，'+t.opening+'°' : t.opening+'°';
}

// 按尺的朝向取外接框。允许尺面旋转，留出挪动中心和延长短边的位置。
export function meterLayout(t:Protractor,lab=false) {
  const spin=t.mode==='转角', base=baseline(t);
  const moving=t.mode!=='读角' && !spin;
  // 跟学缩到手机宽度后仍需一段足够长的手势。斜放接近竖直时半径最小。
  const skew=moving ? (t.clockwise?1:-1)*(lab?16:22) : 0;
  const width=lab?660:800;
  const dots=[0,skew].flatMap(offset=>Array.from({length:181},(_,i)=>polar([0,0],1,base+offset+i)));
  if(spin) dots.push([-1,0],[1,0],[0,1],[0,-1]);
  const range=(i:number)=>[Math.min(0,...dots.map(p=>p[i])),Math.max(0,...dots.map(p=>p[i]))];
  const [l,r]=range(0),[u,d]=range(1);
  const radius=lab ? 256 : Math.min(238,548/(r-l),245/(d-u));
  const height=lab ? Math.ceil((d-u)*radius)+116 : 340;
  const c:Point=[(width-(l+r)*radius)/2,(height-(u+d)*radius)/2+(moving?12:0)];
  const from:Point=moving?[c[0]+(t.clockwise?-1:1)*radius*(lab ? .22 : .31),c[1]-radius*.15]:c;
  const at=(angle:number,size=1)=>polar(c,radius*size,angle);
  const first=at(t.start,.92),last=at(toward(t),.99);
  return { width,height,radius,c,from,first,last,base,skew,at };
}
export function protractorDrawing(t:Protractor,plan:ReturnType<typeof layout>) {
  const {c,from,skew,first,last,at}=meterLayout(t);
  if(t.mode==='转角') {
    plan.add('ready',tap(...c),undefined,'固定顶点，留下起始边');
    const end=at(toward(t,Math.min(90,t.opening)),.92);
    plan.add('turn',t.opening<20?tap(...end):swipe(first,end),undefined,'看射线扫过的部分');
    plan.add('ready',tap(...at(toward(t,t.opening/2),.54)),undefined,'用转过的量判别角');
    return;
  }
  plan.add('move',t.mode==='读角'?tap(...c):drag(from,c),undefined,'量角器中心对准顶点');
  plan.add('turn',t.mode==='读角'?swipe(c,first):swipe(at(t.start+skew,.92),first),undefined,'让零度刻度线和起始边重合');
  plan.add('ready',tap(...at(t.start,t.clockwise ? .82 : .68)),undefined,t.clockwise?'从左端的零沿外圈读':'从右端的零沿内圈读');
  plan.add('group',t.mode==='画角'?tap(...last):swipe(c,last),undefined,t.mode==='画角'?'在指定刻度点一点':'顺着另一边找到小刻度');
  if(t.mode==='画角') plan.add('group',swipe(c,last),undefined,'从顶点通过刚才的点画出另一条边');
}
