/** 四个格点定两条直线。是否相交由方向决定，与屏幕上能显示多长无关。 */
import {along,beyond} from './book-math-straight.ts';
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
export type LinePair=Extract<MathTool,{kind:'linePair'}>;
export const pairLabels=['相交','互相平行','重合'];
export const pairGrid=Array.from({length:55},(_,i):Point=>[80+64*(i%11),42+64*Math.floor(i/11)]);
const cross=([a,b]:Point,[c,d]:Point)=>a*d-b*c;
const diff=([a,b]:Point,[c,d]:Point):Point=>[a-c,b-d];
export function pairType([a,b,c,d]:Point[]) {
  const u=diff(b,a);
  if(cross(u,diff(d,c))) return pairLabels[0];
  return cross(u,diff(c,a))?pairLabels[1]:pairLabels[2];
}

export function intersection([a,b,c,d]:Point[]) {
  const v=diff(d,c),den=cross(diff(b,a),v);
  if(den) return along(a,b,cross(diff(c,a),v)/den);
}
export const extended=(a:Point,b:Point,t:number)=>along(b,beyond(a,b),t);
export function pairDemo(t:LinePair) {
  if(t.mode==='自画') return ['每两点定一条直线','沿原方向向两边延长，再判断'];
  if(t.mode==='纸条') return ['有一个角是90°，其余三个也是90°','相邻两个角的度数和是180°'];
  return [pairType(t.points!)==='相交'?'相交':'互相平行'];
}
export function pairPlotInk(points:Point[],chosen?:string):Point[][] {
  const strokes=points.map(p=>[p]);
  if(chosen) strokes.push([[1,pairLabels.indexOf(chosen)+1]]);
  return strokes;
}
export function readPairPlot(ink:Point[][]) {
  if(ink.length>5||ink.some(p=>p.length!==1)) return;
  const points=ink.slice(0,4).map(p=>p[0]);
  const index=ink[4]?.[0][1];
  if(points.some(([x,y],i)=>!pairGrid.some(([a,b])=>a===x&&b===y)||
    (i%2===1&&x===points[i-1][0]&&y===points[i-1][1]))) return;
  if(ink.length===5&&(ink[4][0][0]!==1||!Number.isInteger(index)||!pairLabels[index-1])) return;
  return {points,chosen:pairLabels[index-1]};
}
export function pairPlotMark(ink:Point[][]) {
  const v=readPairPlot(ink);
  if(v?.chosen)return pairType(v.points)===v.chosen?'符合所画直线':v.chosen;
}
export const strips=(angle:number):Point[]=>{
  const r=angle*Math.PI/180,dx=132*Math.cos(r),dy=132*Math.sin(r);
  return [[160,170],[640,170],[400-dx,170+dy],[400+dx,170-dy]];
};
export const pairExample:Point[]=[[208,106],[592,106],[208,234],[592,234]];
export function linePairDrawing(t:LinePair,plan:ReturnType<typeof layout>) {
  const [a,b,c,d]=t.points??(t.mode==='纸条'?strips(45):pairExample);
  plan.add('ready',swipe(a,b),undefined,'看第一条直线的方向');
  plan.add('group',swipe(c,d),undefined,'看第二条直线的方向');
  if(t.mode==='纸条'){
    plan.add('move',swipe(d,[400,38]),undefined,'转动一根纸条，观察四个角');
    plan.add('result',tap(400,170),undefined,'把其中一个角调到直角');
  } else if(t.mode==='贴尺'){
    plan.add('move',swipe(along(a,b,.5),along(c,d,.5)),undefined,'保持直尺方向不变，移向第二条线');
    plan.add('result',tap(...d),undefined,'看看尺边能不能和整条线重合');
  } else {
    plan.add('move',swipe(c,extended(d,c,1)),undefined,'两条线都沿原方向延长');
    plan.add('result',tap(...(intersection([a,b,c,d])??along(c,d,.5))),undefined,'看两条线延长后的位置关系');
  }
}
