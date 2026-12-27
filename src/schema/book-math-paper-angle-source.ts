/** 实际折痕处选角和射线绕端点转一周使用两种笔迹，均可调换方向。 */
import {z} from 'zod';
import {arcDemo} from './book-math-paper-angle.ts';
import type {MathBlank} from './book-math-lesson.ts';
const mode=z.enum(['折角','整转']);
export const paperAngleTool=z.strictObject({kind:z.literal('paperAngle'),mode});
export type PaperAngle=z.infer<typeof paperAngleTool>;
export const paperArcShape={kind:z.literal('paperArc'),mode};
export function paperAngleProblem(t:PaperAngle,blanks:MathBlank[],demo:string[],keys:string[][]){
  const [b]=blanks;
  if(blanks.length!==1||b.kind!=='paperArc'||b.mode!==t.mode||keys[0].join()!==(t.mode==='折角'?'135°':'360°'))
    return '标角请给出折痕旁的角或完整转动的度数';
  if(arcDemo(t.mode).join('|')!==demo.join('|'))return '角的示范应说明怎样得到这个度数';
}
