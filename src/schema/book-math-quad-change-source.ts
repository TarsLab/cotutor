/** 每个模型的变化范围由几何条件固定。示范后仍须留出独立记录发现的格子。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {changes} from './book-math-quad-change.ts';
export const quadChangeTool=z.strictObject({kind:z.literal('quadChange'),mode:z.enum(changes)});
export type QuadChange=z.infer<typeof quadChangeTool>;
export function quadChangeProblem(_t:QuadChange,blanks:MathBlank[],_demo:string[],_keys:string[][]){
  if(!blanks.length||blanks.some(b=>b.kind!=='digits'&&b.kind!=='choice'))return '变换图形后请用数或选项记录观察结果';
}
