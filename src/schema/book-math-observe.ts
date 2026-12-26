/**
 * 把观察者所在的位置换成同一套相机方向，试转和跟学共用。长方体从左看和从右看
 * 都用深和高，俯视要保留观察者站在哪一边。纸面转动不会改变物体间的相对位置。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { tap, swipe } from './book-lesson-story.ts';
import { lerp, type View } from './book-math-space.ts';

export type Observe = Extract<MathTool,{kind:'observe'}>;
export type Solid = Observe['objects'][number];
export type Place = Observe['view'];
const half=Math.PI/2;
const yaws={前:0,右:half,后:Math.PI,左:-half};
export function looking(place:Place, from:Observe['from']='前'):View {
  if (place==='上'||place==='下') return {yaw:yaws[from],elevation:place==='上'?half:-half};
  return {yaw:yaws[place],elevation:0};
}

export function sight(t:Observe,progress:number):View {
  if (t.turn!==undefined) {
    const sign=t.view==='上'?1:-1;
    return {yaw:sign*.58,elevation:sign*.42,roll:progress*t.turn*Math.PI/180};
  }
  const end=looking(t.view,t.from);
  return {yaw:lerp(.58,end.yaw,progress),elevation:lerp(.39,end.elevation,progress)};
}
export function dieValue([face,side,above]:number[], place:Place) {
  return {前:face,右:side,上:above,左:7-side,后:7-face,下:7-above}[place];
}
export function shapeOutline(t:Observe) {
  if (t.objects.length!==1) return;
  const p=t.objects[0], top=t.view==='上'||t.view==='下';
  if (p.shape==='球') return '圆';
  if (p.shape==='圆柱') return top ? '圆' : p.height===p.radius*2 ? '正方形' : '长方形';
  if (p.shape==='方块') {
    const [w,h,d]=p.size;
    const square=top ? w===d : (t.view==='左'||t.view==='右' ? d : w)===h;
    return square ? '正方形':'长方形';
  }
}
export function observeDemo(t:Observe) {
  if (t.turn!==undefined) return '整体转动，连接处不变';
  const first=t.objects[0];
  const what=first.shape==='数字块' ? String(dieValue(first.known,t.view)) : shapeOutline(t);
  return '从'+t.view+'面看'+(what?'到'+what:'');
}
export function observeDrawing(t:Observe,plan:ReturnType<typeof layout>) {
  plan.add('ready',tap(237,167),undefined,t.turn ? '先找两个物体接在一起的地方' : '先看物体原来的摆法');
  plan.add('turn',swipe([526,262],[746,262]),undefined,t.turn ? '让两个物体一起转' : '换到观察者的位置');
  plan.add('ready',tap(237,167),undefined,t.turn ? '看物体相接的位置有没有变' : '从这个位置正对物体看');
}
