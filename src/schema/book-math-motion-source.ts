/** 按图中角度及正反面核对平移的同组物体。旋转展示只指定物体与方向，运动轨迹由舞台算出。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { partners, type Overlay } from './book-math-motion.ts';

export const motionTool=z.strictObject({
  kind:z.literal('motion'), item:z.enum(['lift','slide','box','wheel','rotor','wind','top','triangle','quarter','clock']),
  reverse:z.literal(true).optional(),
}).refine(t=>!t.reverse || !['lift','slide','box'].includes(t.item),'平移没有顺时针方向');
const pose=z.strictObject({
  x:z.int().min(75).max(725), y:z.int().min(66).max(264), angle:z.int().min(0).max(359), flip:z.literal(true).optional(),
});
export const overlayTool=z.strictObject({
  kind:z.literal('overlay'), item:z.enum(['house','fish']), from:z.int().min(0).max(7),
  poses:z.array(pose).min(3).max(8),
}).refine(t=>t.from<t.poses.length && t.poses.every((a,i)=>t.poses.slice(0,i).every(b=>Math.hypot(a.x-b.x,a.y-b.y)>=122)),
  '用于试摆的物体重叠或起点不存在');
export function overlayProblem(t:Overlay,blanks:MathBlank[],keys:string[][]) {
  const ids=partners(t), probe=t.poses[t.from], b=blanks[0];
  const same=ids.filter(i=>t.poses[i].angle===probe.angle && t.poses[i].flip===probe.flip);
  const label=(i:number)=>String(i+1);
  if (!same.length || blanks.length!==1 || b.kind!=='choice' || !b.many || b.onPage ||
      b.choices.join()!==ids.map(label).join() || keys[0]?.length!==1 || keys[0][0]!==same.map(label).join('、'))
    return '只能平移到朝向和细节都相同的物体，候选中不含原图本身';
}
