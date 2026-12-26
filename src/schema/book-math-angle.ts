/**
 * 角由同一顶点引出的两条射线确定。讲解用扇面或三角尺改变开口，孩子在点子图上选顶点和两条边。
 * 核对只用格点间的整数向量，图形平移、转向、拉长某条边或换屏都不改变角的大小。
 */
import type { MathBlank, MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import { along } from './book-math-straight.ts';

export type Angle=Extract<MathTool,{kind:'angle'}>;
export type Angles=Extract<MathBlank,{kind:'angles'}>;
export const kinds=['锐角','直角','钝角'] as const;
export type AngleName=typeof kinds[number];
type Ink=Point[][];
export const angleName=(opening:number):AngleName=>kinds[opening<90 ? 0 : opening===90 ? 1 : 2];
const rad=Math.PI/180;
export function polar([x,y]:Point,r:number,degrees:number):Point {
  return [x+r*Math.cos(rad*degrees),y-r*Math.sin(rad*degrees)];
}
export function angleDemo(t:Angle) {
  const name=angleName(t.opening);
  switch(t.mode){
    case '折角':return '两次折痕相交成直角';
    case '开扇':return '张口越大，角越大';
    case '画直角':return '沿三角尺的两条直角边画';
    case '比角':return (name==='直角'?'与直角重合，':name==='锐角'?'比直角小，':'比直角大，')+'是'+name;
    case '拼角':return '合起来是'+name;
    case '画角':return '1个顶点，2条边';
  }
}

export function angleDiagram(t:Angle) {
  const sense=t.clockwise?-1:1, start=t.start??0;
  const fan=t.mode==='开扇', square=t.mode==='比角'||t.mode==='画直角';
  const border=Math.max(t.opening,square?90:0);
  const vectors:Point[]=[[0,0],...Array.from({length:border+1},(_,i)=>polar([0,0],1,start+sense*i))];
  const range=(i:number)=>[Math.min(...vectors.map(p=>p[i])),Math.max(...vectors.map(p=>p[i]))];
  const [l,r]=range(0),[top,bottom]=range(1);
  const radius=Math.min(266, (square?344:604)/(r-l),215/(bottom-top));
  const center:Point=[(square?257:400)-(l+r)*radius/2,166-(top+bottom)*radius/2];
  const at=(n:number,size=1):Point=>polar(center,radius*size,start+sense*n);
  return {start,sense,radius,center,at,first:at(0),last:at(t.opening),fan,square};
}

export function angleDrawing(t:Angle,plan:ReturnType<typeof layout>){
  if(t.mode==='折角'){
    plan.add('move',drag([400,294],[400,46]),undefined,'先对折一次，压出一条直的折痕');
    plan.add('move',drag([291,128],[509,128]),undefined,'再把第一条折边两头重合');
    plan.add('ready',tap(420,150),undefined,'找两条折边组成的直角');
    return;
  }
  const {first,last,center,at}=angleDiagram(t);
  plan.add('ready',tap(...center),undefined,t.mode==='开扇'?'按住扇钉':'先找到公共的端点');
  if(t.mode==='比角'){
    plan.add('move',drag([658,177],center),undefined,'三角尺的直角顶点放在角的顶点上');
    plan.add('group',swipe(center,first),undefined,'让一条边重合');
  }else if(t.mode==='开扇') {
    plan.add('turn',swipe(at(6,.91),at(t.opening,.91)),undefined,'固定扇钉，把折扇张开');
  }else{
    plan.add('group',swipe(center,t.mode==='拼角'?at(t.split!):first),undefined,
      t.mode==='拼角'?'先摆好第一个角':'从顶点引出一条射线');
    if(t.mode==='画直角') plan.add('move',drag([658,177],center),undefined,'对准顶点，一条直角边贴紧刚画的边');
    plan.add('group',swipe(center,last),undefined,t.mode==='拼角'?'顶点重合，两个角有一条公共边':'从同一顶点引出另一条射线');
  }
  plan.add('ready',tap(...along(center,at(t.opening/2),.33)),undefined,'看两条边张开的大小');
}

export const gridColumns=9,gridRows=7;
export const gridCenter=(gridColumns*gridRows-1)/2;
const dotAt=(i:number):Point=>[i%gridColumns,Math.floor(i/gridColumns)];
export const angleDots=Array.from({length:gridRows*gridColumns},(_,i):Point=>{
  const [x,y]=dotAt(i);
  return [52+x*70,46+y*70];
});
export type RayPair={dots:number[];name?:AngleName};
export function directionSize([x,y]:Point,[u,v]:Point,[a,b]:Point) {
  const dot=(u-x)*(a-x)+(v-y)*(b-y);
  const cross=Math.abs((u-x)*(b-y)-(v-y)*(a-x));
  if(!cross) return;
  // 有序取向互换时叉积变号，取绝对值。约去边长后以同一对整数表示相同的张角。
  let m=Math.abs(dot),n=cross;
  while(n) [m,n]=[n,m%n];
  return {name:kinds[dot>0?0:dot<0?2:1],key:dot/m+','+cross/m};
}
export function gridOpening(dots:number[]){
  if(dots.length!==3) return;
  return directionSize(dotAt(dots[0]),dotAt(dots[1]),dotAt(dots[2]));
}
export function angleInk(rows:RayPair[]):Ink {
  return rows.flatMap(({dots,name},i)=>{
    if(!dots.length) return [];
    const points=dots.map((k):Point=>[k+1,40+i]);
    if(name) points.push([kinds.indexOf(name)+1,43+i]);
    return [points];
  });
}
export function readAngles(t:Angles,ink:Ink):RayPair[]|undefined {
  const rows=Array.from({length:t.count},():RayPair=>({dots:[]}));
  for(const stroke of ink) {
    if(!stroke.length || stroke.length>4) return;
    const i=stroke[0][1]-40;
    if(!Number.isInteger(i)||!rows[i]||rows[i].dots.length) return;
    const dots=rows[i].dots;
    for(const [j,[k,y]] of stroke.entries()){
      if(!Number.isInteger(k) || k<1) return;
      if(j===3) {
        if(t.count!==3 || y!==43+i || !kinds[k-1]) return;
        rows[i].name=kinds[k-1];
        continue;
      }
      if(y!==40+i || k>angleDots.length || dots.includes(k-1) || t.vertex && j===0 && k-1!==gridCenter) return;
      dots.push(k-1);
    }
  }
  return rows;
}

export const distinctAngles='三个角大小不同且名称相符';
export function angleMark(t:Angles, ink:Ink) {
  const rows=readAngles(t,ink);
  if(!rows || rows.some(row=>row.dots.length!==3 || t.count===3 && !row.name)) return;
  const values=rows.map(row=>gridOpening(row.dots));
  if(values.some(v=>!v)) return '两边在同一直线上';
  if(t.count===1) return values[0]!.name;
  if(values.some((v,i)=>v!.name!==rows[i].name)) return '角的名称与画法不符';
  return new Set(values.map(v=>v!.key)).size===3 ? distinctAngles : '有一样大的角';
}
