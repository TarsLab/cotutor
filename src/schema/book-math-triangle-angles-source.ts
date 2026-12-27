/** 根据已给条件复算三个角。等腰题只准填一个已知角，等边题不需要给任何角度。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {angleWork,type TriangleAngles} from './book-math-triangle-angles.ts';
const degree=z.number().int().min(15).max(145);
export const triangleAnglesTool=z.strictObject({
  kind:z.literal('triangleAngles'),mode:z.enum(['两角','等边','顶角','底角']),
  a:degree.optional(),b:degree.optional(),place:z.enum(['左上','右下']).optional(),all:z.literal(true).optional(),
}).refine(t=>{
  if(t.mode==='两角')return !!t.a&&!!t.b&&t.a+t.b<=165;
  if(t.b||t.place)return false;
  if(t.mode==='等边')return !t.a&&!!t.all;
  if(!t.a)return false;
  return t.mode==='顶角'?!(t.a%2):t.a<=82;
},'请核对已知角、未知角的位置和度数');
export function triangleAnglesProblem(t:TriangleAngles,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=angleWork(t);
  if(blanks.length!==w.answers.length||blanks.some((b,i)=>b.kind!=='digits'||b.suffix!=='°'||keys[i].join()!==String(w.answers[i]))||
    demo.join()!==w.demo.join())return '三角形内角的度数或次序和题意不符';
}
