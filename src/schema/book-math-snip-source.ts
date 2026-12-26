/** 剪纸示范从剪口和留下的部分算出角数，核对孩子的剪法和数出的结果。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { cutModes, sampleCut, type Snip } from './book-math-snip.ts';

export const snipTool=z.strictObject({kind:z.literal('snip'),mode:z.enum(cutModes)});
export function snipProblem(t:Snip, fields:MathBlank[], demo:string[], keys:string[][]) {
  const n=String(sampleCut(t).kept.length);
  if(demo[0]!=='还剩'+n+'个角') return '示范中角的个数和剪口不符';
  if(fields.length!==2 || fields[0].kind!=='cut' || fields[1].kind!=='digits' ||
    keys[0]?.length!==1 || keys[0][0]!==t.mode || keys[1]?.length!==1 || keys[1][0]!==n)
    return '请依次核对剪口经过的顶点和剩下的角数';
}
