/** 按题面的位数检查小数读法，读出末尾的零。古代算筹只演示图中一至五根的摆法。 */
import { z } from 'zod';
import { decimalVoices,type DecimalName } from './book-math-decimal-name.ts';
import type { MathBlank } from './book-math-lesson.ts';
export const decimalNameTool=z.strictObject({
  kind:z.literal('decimalName'),value:z.string().regex(/^(?:0|[1-9]\d?)\.\d{1,2}$/),rods:z.literal(true).optional(),
}).refine(t=>!t.rods||/^[1-5]\.[1-5]{2}$/.test(t.value),'算筹示例用一位整数、两位小数，每位一到五');
export function decimalNameProblem(t:DecimalName,blanks:MathBlank[],keys:string[][],demo:string[]){
  const word=decimalVoices(t.value).join('');
  if(!demo.some(s=>s.includes(t.rods?t.value:word)))return '请在示范中保留原小数的读法或算筹表示的数';
  if(!blanks.length)return;
  if(t.rods||blanks.length!==1||blanks[0].kind!=='choice'||blanks[0].many||keys[0].length!==1||keys[0][0]!==word)
    return '小数点左边照整数读，右边按顺序逐位读，遇到零也要读出来';
}
