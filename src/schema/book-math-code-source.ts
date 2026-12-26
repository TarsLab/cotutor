/** 编号的分段、题面和补零示范须一致。观察号码结构不需要提供完整号码。 */
import { z } from 'zod';
import { type CodeTool, codeBands } from './book-math-code.ts';
import type { MathBlank } from './book-math-lesson.ts';

const band = z.strictObject({
  name: z.string().trim().min(1).max(7).regex(/^[^\r\n]+$/),
  places: z.int().min(1).max(8),
  value: z.int().nonnegative().optional(),
});
export const codeTool = z.strictObject({ kind:z.literal('code'), bands:z.array(band).min(2).max(5) });
export const serialShape = { kind:z.literal('serial'), places:z.int().min(2).max(12) };

export function codeProblem(t:CodeTool, blanks:MathBlank[], demo:string[], keys:string[][]) {
  const bands = codeBands(t);
  const width = bands.at(-1)!.end;
  if (width>18 || bands.some(b=>b.text && b.text.length > b.places)) return '编号超出预留位数';
  const filled = bands.every(b=>b.text !== undefined);
  if (!filled && bands.some(b=>b.text !== undefined)) return '观察位置时各段都要留空';
  const example = bands.map(b=>b.text ?? b.places+'位').join(' ');
  if (demo[0] !== example) return '分段示范和编号不符';
  if (blanks.some(b=>b.kind==='serial')) {
    const first = blanks[0];
    if (blanks.length !== 1 || first.kind !== 'serial' || first.places !== width || !filled ||
      keys[0]?.length !== 1 || keys[0][0] !== bands.map(b=>b.text).join('')) return '编号位数或补零方式不符';
  }
}
