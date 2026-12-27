/** 只允许一处矩形缺口或凸台。比较题不代入教材没有标注的尺寸。 */
import { z } from 'zod';
import { stepRoles,stepResults,type StepShape } from './book-math-step-shape.ts';
import type { MathBlank } from './book-math-lesson.ts';
const edge=z.int().min(1).max(1000);
export const stepShapeTool=z.strictObject({
  kind:z.literal('stepShape'),shape:z.enum(['缺角','凹口','凸台']),right:z.literal(true).optional(),
  width:edge,height:edge,span:edge,depth:edge,
  mode:z.enum(['比一比','算周长','剪去一块','分成两块','补成整块']),
  asks:z.array(z.enum(stepRoles)).max(9),
}).refine(t=>t.span<t.width&&(t.shape==='凸台'||t.depth<t.height)&&
  (!t.right||t.shape==='缺角')&&
  (t.mode!=='分成两块'||t.shape==='缺角')&&
  (t.shape!=='凸台'||t.mode==='比一比'||t.mode==='算周长')&&
  (t.mode!=='比一比'||t.asks.every(k=>k==='比较'||k==='另答'))&&
  (t.mode==='比一比'||!t.asks.includes('比较')),'检查缺口的尺寸、方向和题目要比较的量');
export function stepShapeProblem(t:StepShape,blanks:MathBlank[],keys:string[][]) {
  const values=stepResults(t);
  if(t.asks.length!==blanks.length)return '缺角图形的问法与格数不符';
  for(const [i,k] of t.asks.entries()){
    const v=values[k],field=blanks[i];
    if(v===undefined)continue;
    if(keys[i].length!==1||keys[i][0]!==String(v)||field.kind!==(k==='比较'?'choice':'digits'))
      return '第'+(i+1)+'格与缺角或凸台处的长度、面积变化不符';
  }
}
