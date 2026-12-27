/** 描线和涂色分别记录，绕线示范不把插图的屏幕长度当成厘米数。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { outlines,type Border } from './book-math-border.ts';
const shape=z.enum(outlines);
export const borderTool=z.strictObject({
  kind:z.literal('border'),shape,mode:z.enum(['描边','涂面','绕线']),
}).refine(t=>t.mode!=='绕线'||t.shape==='叶片'||t.shape==='圆','绕线选用曲边图');
export const paintShape={kind:z.literal('paint'),shape,surface:z.literal(true).optional()};
export function borderProblem(t:Border,blanks:MathBlank[],keys:string[][]) {
  const paint=blanks.filter(b=>b.kind==='paint');
  if(paint.length>1)return '一个轮廓只用一幅画';
  if(!paint.length)return;
  const b=paint[0],k=keys[blanks.indexOf(b)];
  if(t.mode==='绕线'||b.shape!==t.shape||!!b.surface!==(t.mode==='涂面')||
     k.length!==1||k[0]!== (b.surface?'一周和面':'一周'))return '描一周、涂面与图形不匹配';
}
