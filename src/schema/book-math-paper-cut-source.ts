/** 按书中的两次折纸方式核对剪角。上边和右边是折痕，下边和左边是开口边。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import type { Cutout } from './book-math-paper-cut.ts';
export const paperCutTool=z.strictObject({kind:z.literal('paperCut'),model:z.enum(['one','pair','apart','ring','upper','lower'])});
export function cutoutProblem(t:Cutout,blanks:MathBlank[],keys:string[][]) {
  if(t.model!=='upper' && t.model!=='lower') return;
  const b=blanks[0];
  if (blanks.length!==1 || b.kind!=='choice' || b.choices.join()!=='图案1,图案2' || b.many ||
      keys[0]?.length!==1 || keys[0][0]!==(t.model==='upper'?'图案2':'图案1'))
    return '两条折痕相交处剪开才会在纸中央留下孔';
}
