/** 小棒实验和围栏比较共用受力示意，问题分别问不易变形的图形和带支撑的围栏。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {frameAnswer,type BraceFrame} from './book-math-brace-frame.ts';
export const braceFrameTool=z.strictObject({kind:z.literal('braceFrame'),mode:z.enum(['小棒','围栏'])});
export function braceFrameProblem(t:BraceFrame,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {key,line,choices}=frameAnswer(t),[b]=blanks;
  if(demo.join()!==line||blanks.length!==1||b.kind!=='choice'||b.many||b.choices.join()!==choices.join()||keys[0].join()!==key)
    return '请核对固定底边后哪一个框架有三角形支撑';
}
