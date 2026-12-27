/** 独立答卷只收题目的分割要求。装稿时沿演示画法重切一次，检查每块形状及示范文字。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {cutDemo,cutExamples,cutInk,sliceLinesMark,sliceTasks} from './book-math-paper-slice.ts';
const task=z.enum(sliceTasks);
export const sliceLinesShape={kind:z.literal('sliceLines'),task};
export const paperSliceTool=z.strictObject({kind:z.literal('paperSlice'),task});
export type PaperSlice=z.infer<typeof paperSliceTool>;
export function paperSliceProblem(t:PaperSlice,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const [b]=blanks;
  if(blanks.length!==1||b.kind!=='sliceLines'||b.task!==t.task||keys[0].join()!==t.task||
    sliceLinesMark(t.task,cutInk(cutExamples[t.task]))!==t.task)return '请按剪纸要求检查分出的图形';
  if(demo.join('|')!==cutDemo(t.task).join('|'))return '请按演示连线逐块核对';
}
