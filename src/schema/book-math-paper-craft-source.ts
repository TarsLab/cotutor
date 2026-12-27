/** 折角只折一小块，每折一角新增一边。信封只判断能否确定，不把一种猜测限定为答案。 */
import { z } from 'zod';
import { paperOutline,type Craft } from './book-math-paper-craft.ts';
import type { MathBlank } from './book-math-lesson.ts';
export const craftTool=z.strictObject({
  kind:z.literal('paperCraft'),model:z.enum(['折角','折方形','信封','等腰尺','长短尺']),
});
export function craftProblem(t:Craft,blanks:MathBlank[],keys:string[][]) {
  const expected=t.model==='折角'? [1,2,3,4].map(k=>String(paperOutline(k).length)):
    t.model==='折方形'?['相等']:t.model==='信封'?['不能']:['4',t.model==='等腰尺'?'相等':'不相等'];
  if(blanks.length!==expected.length || expected.some((v,i)=>keys[i].length!==1||keys[i][0]!==v ||
    blanks[i].kind!==(v==='4'||t.model==='折角'?'digits':'choice')))return '折角的边数、两边的关系或猜图的条件不符';
}
