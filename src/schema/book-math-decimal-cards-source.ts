/** 编稿时枚举四张卡片排成的小数，按不同的写法核对总数。 */
import { z } from 'zod';
import { cardRows,type DecimalCards } from './book-math-decimal-cards.ts';
import type { MathBlank } from './book-math-lesson.ts';
export const decimalCardsTool=z.strictObject({
  kind:z.literal('decimalCards'),digits:z.string().regex(/^[1-9]{3}$/).refine(v=>new Set(v).size===3),
});
export function decimalCardsProblem(t:DecimalCards,blanks:MathBlank[],keys:string[][]){
  const count=new Set(cardRows(t.digits).flat()).size;
  if(blanks.length!==1||blanks[0].kind!=='digits'||keys[0].length!==1||keys[0][0]!==String(count))
    return '三张数字卡和一张小数点卡要全部用到，两种点位的排法要合计';
}
