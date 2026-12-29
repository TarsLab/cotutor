/** 按图中角度及正反面核对平移的同组物体。旋转展示只指定物体与方向，运动轨迹由舞台算出。 */
import { sameMathValues } from './book-math-values.ts';
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { overlayMatches,partners,turnStep,type Overlay } from './book-math-motion.ts';

export const motionTool=z.strictObject({
  kind:z.literal('motion'), item:z.enum(['lift','slide','box','wheel','rotor','wind','top','triangle','quarter','clock']),
  reverse:z.literal(true).optional(),
}).refine(t=>!t.reverse || !['lift','slide','box'].includes(t.item),'平移没有顺时针方向');
const pose=z.strictObject({
  x:z.int().min(75).max(725), y:z.int().min(66).max(264), angle:z.int().min(0).max(359), flip:z.literal(true).optional(),
});
export const overlayTool=z.strictObject({
  kind:z.literal('overlay'), item:z.enum(['house','fish','triangle']),turn:z.literal(true).optional(), from:z.int().min(0).max(7),
  poses:z.array(pose).min(3).max(8),
}).refine(t=>(!t.turn||t.item==='triangle'&&t.poses.every(p=>p.angle%turnStep===0))&&
  t.from<t.poses.length && t.poses.every((a,i)=>t.poses.slice(0,i).every(b=>Math.hypot(a.x-b.x,a.y-b.y)>=122)),
  '试摆的物体要分开并指定起点，转动三角板时每个方向须能用转向键到达');
export function overlayProblem(t:Overlay,blanks:MathBlank[],keys:string[][]) {
  const ids=partners(t),same=overlayMatches(t),b=blanks[0];
  const label=(i:number)=>String(i+1);
  if (!same.length || blanks.length!==1 || b.kind!=='choice' || !b.many || (b.onPage&&t.item!=='triangle') ||
      !sameMathValues(b.choices,ids.map(label)) || keys[0]?.length!==1 || keys[0][0]!==same.map(label).join('、'))
    return t.turn?'旋转要改变方向并保持同一面，候选中不含原图本身':'只能平移到朝向和细节都相同的物体，候选中不含原图本身';
}
