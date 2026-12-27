/** 讲解用节气轮与正午影子。个人观察记录不能拿示意图判分。 */
import { z } from 'zod';
import type { SolarTerms } from './book-math-solar-terms.ts';
import type { MathBlank } from './book-math-lesson.ts';
export const solarTermsTool=z.strictObject({
  kind:z.literal('solarTerms'),mode:z.enum(['四季','二分二至','测影']),
});
export function solarTermsProblem(t:SolarTerms,blanks:MathBlank[],keys:string[][]){
  if(!blanks.length)return;
  const expected=t.mode==='四季'?['6','24']:t.mode==='测影'?['冬至','夏至']:['春分','夏至','秋分','冬至'];
  if(expected.length!==blanks.length||expected.some((s,i)=>keys[i].length!==1||keys[i][0]!==s||
      blanks[i].kind!==(t.mode==='四季'?'digits':'choice')))
    return '按每季和全年、从春分起的四个位置，或北方正午影最长和白昼最长的顺序核对';
}
