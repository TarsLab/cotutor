/** 加减法题稿按小数位数对齐后重算，逐位横线从右向左绑格，整行书写可带末尾的零。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { mathText } from './book-math-order.ts';
import { sumWork, sumParts, type PlaceSum } from './book-math-place-sum.ts';

const numeral = z.string().regex(/^(?:0|[1-9]\d{0,2})(?:\.\d{1,2})?$/);
export const placeSumTool = z.strictObject({
  kind:z.literal('placeSum'), a:numeral, b:numeral, op:z.enum(['+','−']),
  paper:z.enum(['digits','line']).optional(),
}).refine(t => {
  const { left, right } = sumParts(t.a,t.b);
  return t.op === '+' || Number(left) >= Number(right);
}, '减法的差不能小于零');

export function sumProblem(tool:PlaceSum, blanks:MathBlank[], demo:string[], keys:string[][]) {
  const { a,b,op,paper } = tool;
  const { total,result,scale } = sumWork(tool);
  if (mathText(demo[0]) !== a+op+b+'='+total) return '加减法竖式的示范与重新计算的结果不符';
  if (!paper) return blanks.length ? '加减法竖式需要指定作答方式' : undefined;
  if (paper === 'digits') {
    if (blanks.length !== result.length || result.some((n,i) => blanks[i].kind !== 'digits' ||
        keys[i]?.length !== 1 || keys[i][0] !== String(n))) return '逐位加减要从最低位开始填';
  } else if (blanks.length !== 1 || blanks[0].kind !== (scale ? 'expression' : 'digits') || keys[0]?.[0] !== total ||
    keys[0].some(k => !/^(?:0|[1-9]\d{0,3})(?:\.\d{1,2})?$/.test(k) || Number(k) !== Number(total))) {
    return '加减法竖式的得数或小数点不符';
  }
}
