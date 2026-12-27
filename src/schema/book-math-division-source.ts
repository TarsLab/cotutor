/** 编译时重算商、每行积与余数。原页预印第一步、补数字或先判断商的位数分别核对。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { divisionLengths, divisionWork, type DivisionTool } from './book-math-division.ts';
import { mathText } from './book-math-order.ts';

export const divisionTool = z.strictObject({
  kind: z.literal('longDivision'), a: z.int().min(10).max(9999), b: z.int().min(1).max(9),
  compact: z.literal(true).optional(), verify: z.literal(true).optional(),
  paper: z.enum(['digits', 'answer', 'work', 'predict']).optional(), given: z.literal(true).optional(),
});

export function divisionProblem(tool: DivisionTool, blanks: MathBlank[], demo: string[], keys: string[][]) {
  const { a, b, paper, given } = tool;
  if (a >= 1000 && paper === 'digits') return '四位数竖式请用整行商和演算区';
  const { fields, quotient, remainder, turns } = divisionWork(tool);
  if (given && (paper !== 'digits' || quotient < 10 || turns[0].column.remainder))
    return '除法竖式的预印首步应恰好分完，还能往下分';
  const result = a + '÷' + b + '=' + quotient + (remainder ? '……' + remainder : '');
  const check = quotient + '×' + b + (remainder ? '+' + remainder : '') + '=' + a;
  if (mathText(demo[0]) !== mathText(result) || demo.length !== 1 + Number(!!tool.verify) ||
      tool.verify && mathText(demo[1]) !== check) return '除法示范、余数或验算不符';
  if (!paper) return blanks.length ? '除法答格须指定卷面' : undefined;
  const offset = Number(paper === 'predict');
  if (offset) {
    const first = blanks[0];
    if (first?.kind !== 'choice' || first.choices.join() !== divisionLengths.slice(0, String(a).length).join() ||
        keys[0]?.length !== 1 || keys[0][0] !== divisionLengths[String(quotient).length - 1])
      return '商的位数与被除数、除数不符';
  }
  const expected = paper === 'digits' ? fields.map(f => f.digit) : [quotient];
  if (paper === 'digits' && blanks.length > fields.length) expected.push(quotient);
  if (paper !== 'digits' && (remainder || blanks.length > offset + 1)) expected.push(remainder);
  if (expected.length + offset !== blanks.length || expected.some((n, i) => {
    const k = i + offset;
    return blanks[k].kind !== 'digits' || keys[k].length !== 1 || keys[k][0] !== String(n);
  })) return '除法竖式的数位、积、落数、商或余数不符';
}
