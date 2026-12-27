/** 称重题验算。普通秤读整数，细分的千克秤按格换成克或复名数。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { dialValue, weighDemo, type Dial, type Boat } from './book-math-weigh.ts';

export const boatTool = z.strictObject({kind:z.literal('boat'),load:z.enum(['大象','盆花'])});
export const dialTool = z.strictObject({
  kind:z.literal('dial'), unit:z.enum(['克','千克']), capacity:z.int().min(1).max(1000),
  divisions:z.int().min(4).max(100), major:z.int().min(1).max(25), tick:z.int().min(1).max(99),
  arc:z.literal(true).optional(), grams:z.enum(['克','千克和克']).optional(),
});
export function weighProblem(t:Dial|Boat, blanks:MathBlank[], demo:string[], keys:string[][]) {
  if (t.kind === 'dial') {
    if(t.grams){
      const grams=t.tick*50,kg=grams/1000,mix=t.grams==='千克和克';
      const answers=mix?[String(kg),String(Math.floor(kg)),String(grams%1000)]:[String(kg),String(grams)];
      const units=mix?['千克','千克','克']:['千克','克'];
      if(t.arc||t.unit!=='千克'||t.capacity!==5||t.divisions!==100||t.major!==10||
        blanks.length!==units.length||blanks.some((b,i)=>!('suffix' in b)||b.suffix!==units[i]||
          (i?b.kind!=='digits':b.kind!=='decimalKeys'||b.mode!=='等值')||
          keys[i].length!==1||keys[i][0]!==answers[i])||demo.join()!==weighDemo(t))
        return '请按五千克的圆盘秤读小数千克，再按每小格五十克换算';
      return;
    }
    const n = t.divisions/t.major;
    if (!Number.isInteger(n) || n < 2 || n > (t.arc ? 6 : 10) || t.tick >= t.divisions ||
        !Number.isInteger(dialValue(t)) || !Number.isInteger(dialValue(t,t.major))) return '秤的刻度、指针或标数不符';
    if (blanks.length && (blanks.length !== 1 || blanks[0].kind !== 'digits' || blanks[0].suffix !== t.unit ||
        keys[0]?.length !== 1 || keys[0][0] !== String(dialValue(t)))) return '质量读数或单位与秤不符';
  }
  if (demo[0] !== weighDemo(t)) return '称量示范与题面不符';
}
