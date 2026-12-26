/** 让图中的尺、教师的示范和每个原格使用同一长度。画线时不限定先画哪一端。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { rulerMM, rulerAnswer, rulerDemo, type RulerTool } from './book-math-ruler.ts';

export const rulerLimit = z.int().min(1).max(12);
export const rulerTool = z.strictObject({
  kind: z.literal('ruler'), article: z.enum(['线段','回形针','钉子','橡皮','铅笔','书厚','纸条']),
  start: z.int().min(0).max(119), limit: rulerLimit,
  size: z.union([z.int().min(1).max(120), z.string().min(2).max(28)]),
  asks: z.array(z.enum(['mm','dm','cm','cmRest','mmRest','segment'])).max(5),
});

export function rulerProblem(tool: RulerTool, blanks: MathBlank[], demo: string[], keys: string[][]) {
  const { size, asks, start, limit } = tool;
  const mm = rulerMM(size);
  if (!Number.isSafeInteger(mm) || mm <= 0 || start + mm > limit * 10) return '所量的长度、起点或尺长不符';
  if (typeof size === 'string' && (tool.article !== '线段' || asks.length !== 1 || asks[0] !== 'segment') ||
      typeof size === 'number' && asks.includes('segment')) return '画线要给原来的长度条件，读尺请给图中长度';
  if (demo[0] !== rulerDemo(tool) || asks.length !== blanks.length) return '毫米尺示范或答格与题面不符';
  for (const [i, role] of asks.entries()) {
    const b = blanks[i];
    if (role === 'segment' ? b.kind !== 'segment' || limit !== b.limit : b.kind !== 'digits')
      return '毫米尺的答格类型或尺长不符';
    if (keys[i]?.[0] !== rulerAnswer(tool, role) || keys[i].length !== 1) return '所填的读数与毫米尺不符';
  }
}
