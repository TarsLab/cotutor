/** 画线的两点、端点方向和接受的命名都来自同一幅点图。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { between, beyond, lineDemo, lineDots, lineTypes, traceAnswers, type Straight } from './book-math-straight.ts';

const letters=z.string().regex(/^[A-Z]{2,8}$/);
export const traceShape={kind:z.literal('trace'), letters};
export const straightTool=z.strictObject({
  kind:z.literal('straight'),mode:z.enum(lineTypes), letters,
  points:z.array(z.tuple([z.int().min(80).max(720),z.int().min(75).max(265)])).min(2).max(8),
  through:z.string().regex(/^[A-Z]{2}$/),
});

export function straightProblem(t:Straight, blanks:MathBlank[], demo:string[], keys:string[][]) {
  const {points,letters,through}=t;
  if(points.length!==letters.length || new Set(letters).size!==letters.length ||
      points.some((p,i)=>points.slice(0,i).some(q=>between(p,q)<65)) ||
      new Set(through).size!==2 || [...through].some(s=>!letters.includes(s))) return '画线的两点须能在点图上区分';
  const [a,b]=lineDots(t);
  if(t.mode!=='线段' && between(b,beyond(a,b))<58 || t.mode==='直线' && between(a,beyond(b,a))<58) return '请给延伸方向留出空间';
  if(demo[0]!==lineDemo(t)) return '线的命名或端点数与图不符';
  const answers=traceAnswers(t);
  for(const [i,blank] of blanks.entries()) {
    if(blank.kind==='trace' && (blank.letters!==letters || keys[i]?.length!==answers.length ||
      !answers.every(value=>keys[i].includes(value)))) return '作图须按端点方向核对，线段和直线还要接受相反方向';
  }
}
