/**
 * 运动的跟学与试摆共用同一组位置与朝向。平移只改位置，旋转只改方向，两种都不翻面。
 * 三角板的转向用一圈的二十分之一作试摆单位，纸上不要求孩子读角度。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { drag, tap, type Point } from './book-lesson-story.ts';

export type Motion = Extract<MathTool,{kind:'motion'}>;
export type Overlay = Extract<MathTool,{kind:'overlay'}>;
export type Pose = Overlay['poses'][number];
export const origin = (p:Pose):Point => [p.x,p.y];
export const moving = (p:Point, q:Point, f:number):Point => [p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f];

export function travel(t:Motion):Point[] {
  switch(t.item) {
    case 'lift': return [[376,262],[376,79]];
    case 'slide': return [[585,81],[218,258]];
    case 'box': return [[145,170],[655,170]];
    default: return [[400,170],[400,55],[400+(t.reverse?-115:115),170]];
  }
}
export function motionDrawing(t:Motion, plan:LessonLayout) {
  const [a,b,c] = travel(t);
  if (!c) {
    plan.frames.push({phase:'ready',action:tap(...a),note:'记住物体上两个点的位置'});
    plan.frames.push({phase:'move',action:drag(a,b),note:'一起移动，看各点的方向和距离'});
  } else {
    plan.frames.push({phase:'ready',action:tap(...a),note:'找到不动的中心'});
    plan.frames.push({phase:'move',action:drag(b,c),note:'绕着中心转，观察标记经过的路线'});
  }
}

export const partners=(t:Overlay)=>t.poses.map((_,i)=>i).filter(i=>i!==t.from);
export const turnStep=18;
export function overlayMatches(t:Overlay){
  const base=t.poses[t.from];
  return partners(t).filter(i=>{
    const other=t.poses[i];
    return other.flip===base.flip&&(t.turn?other.angle!==base.angle:other.angle===base.angle);
  });
}
// 旋转比较时副本在待比图上原地转。朝向相同的用一小步展示转动怎样打破重合。
export function trialTurn(source:Pose,target:Pose){
  const delta=(target.angle-source.angle+360)%360;
  return delta>180?delta-360:delta||turnStep;
}
export function overlayDrawing(t:Overlay, plan:LessonLayout) {
  const start = origin(t.poses[t.from]);
  plan.frames.push({phase:'ready', action:tap(...start), note:'记住原图的朝向和细节'});
  for (const i of partners(t)) {
    const at=origin(t.poses[i]);
    plan.frames.push({phase:'move',action:t.turn?tap(...at):drag(start,at),
      note:t.turn?'在第'+(i+1)+'个位置试转，比较长边、短边和圆孔':'保持方向，平移到第'+(i+1)+'个位置比较'});
  }
}
