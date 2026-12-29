/** 地理方位只用八个方向，转身练习选择整三小时的方位，避免把四十五度当成一个钟点。 */
import { sameMathValues } from './book-math-values.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {dialDemo,dialKey,dialNames} from './book-math-heading-dial.ts';
const shape=z.strictObject({kind:z.literal('headingDial'),mode:z.enum(['之间','对面','读钟点','转身']),
  from:z.int().min(0).max(11),hour:z.union([z.literal(3),z.literal(6),z.literal(9),z.literal(12)]).optional()});
export type HeadingDial=z.infer<typeof shape>;
export const headingDialTool=shape.refine(t=>
  (t.mode==='读钟点'||t.from<8)&&(t.mode!=='之间'||t.from%2===0)&&(t.mode==='转身')===(t.hour!==undefined),'请核对方位编号和所给钟点');
export function headingDialProblem(t:HeadingDial,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const [b]=blanks,names=dialNames(t);
  if(blanks.length!==1||b.kind!=='choice'||b.many||!sameMathValues(b.choices,names)||
    keys[0].join()!==names[dialKey(t)])return '盘面选择须按正北或正前方起数';
  if(!sameMathValues(demo,dialDemo(t)))return '请按题中朝向检查方向';
}
