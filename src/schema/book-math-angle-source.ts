/** 编稿校验角的方向、角的类别、三角尺的拼法及作答要求。数值只用于构图，不要求先学量角。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { angleName, angleDemo, kinds, distinctAngles, type Angle } from './book-math-angle.ts';

const vertex=z.string().regex(/^[A-Z]$/).optional();
export const angleTool=z.strictObject({
  kind:z.literal('angle'), mode:z.enum(['折角','开扇','画角','画直角','比角','拼角']),
  numbered:z.literal(true).optional(),
  opening:z.int().min(15).max(165), start:z.int().min(0).max(359).optional(),
  clockwise:z.literal(true).optional(), split:z.int().min(15).max(150).optional(), vertex,
});
export const angleShape={kind:z.literal('angles'),count:z.union([z.literal(1),z.literal(3)]),vertex};
export function angleProblem(t:Angle, blanks:MathBlank[], demo:string[], keys:string[][]) {
  if((t.mode==='画直角'||t.mode==='折角') && t.opening!==90 || (t.mode==='拼角')!==(t.split!==undefined) ||
    t.split && (t.split>90 || t.opening-t.split<15 || t.opening-t.split>90)) return '角的开口或拼角的两部分不符';
  if(demo[0]!==angleDemo(t)) return '角的示范与图不符';
  for(const [i,b] of blanks.entries()){
    const k=keys[i]??[];
    if(b.kind==='angles'){
      if(b.vertex!==t.vertex || b.vertex && b.count!==1) return '点子图上的顶点与题目不符';
      if(b.count===3 ? k.length!==1 || k[0]!==distinctAngles :
        !(k.length===1 && k[0]===angleName(t.opening) || t.mode==='画角' && k.length===3 && kinds.every(s=>k.includes(s))))
        return '应核对两条射线的实际夹角';
    }
    if(b.kind==='choice' && b.choices.every(s=>kinds.some(name=>name===s)) && (k.length!==1 || k[0]!==angleName(t.opening)))
      return '角的类别与图形不符';
  }
}
