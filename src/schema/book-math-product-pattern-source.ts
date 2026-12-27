/** 规律只适用于题设范围。逐个用精确积复核规律生成的字符串和独立答格。 */
import { z } from 'zod';
import { calculateProduct } from './book-math-calculator.ts';
import { patternParts, type ProductPattern } from './book-math-product-pattern.ts';
import { mathText } from './book-math-order.ts';
import type { MathBlank } from './book-math-lesson.ts';

const factor=z.int().min(1).max(999999999);
export const productPatternTool=z.strictObject({kind:z.literal('productPattern'),a:factor,b:factor});
export function productPatternProblem(t:ProductPattern,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const parts=patternParts(t), result=calculateProduct(t.a+'×'+t.b);
  if (!parts || parts.result!==result) return '这个乘法不能按所给规律推算';
  if (demo.length!==1 || mathText(demo[0])!==result) return '积的规律示范请只写精确的积';
  if (blanks.length!==1 || !['digits','longDigits'].includes(blanks[0].kind) ||
      keys[0].length!==1 || keys[0][0]!==result) return '积的规律与完整得数不符';
}
