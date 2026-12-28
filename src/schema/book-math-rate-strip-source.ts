/** 先按原题的倍数重算，再检查孩子填的是符号还是实际数量。这里只用正数作一份。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { rateWork, type RateStrip } from './book-math-rate-strip.ts';
export const rateStripTool=z.strictObject({
  kind:z.literal('rateStrip'),mode:z.enum(['产量','彩带','比较']),
  base:z.string().regex(/^(?:0|[1-9]\d{0,3})(?:\.\d{1,3})?$/).refine(v=>Number(v)>0),
  factor:z.string().regex(/^[0-3](?:\.\d)?$/).refine(v=>Number(v)>=.1&&Number(v)<=3),
});
export function rateStripProblem(t:RateStrip,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const {sign,value,demo:lines}=rateWork(t), b=blanks[0];
  if(blanks.length!==1||demo.join()!==lines.join()||(t.mode==='比较'?
    b.kind!=='choice'||b.many||b.choices.join()!=='＞,＜,＝'||keys[0].join()!==sign:
    b.kind!=='decimalKeys'||b.mode!=='等值'||b.suffix!==(t.mode==='产量'?'千克':'元')||keys[0].join()!==value))
    return '核对一份的数、倍数、积的单位和比较符号';
}
