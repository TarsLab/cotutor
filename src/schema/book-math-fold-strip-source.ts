/** 剪纸中的每层只有半只蝴蝶，制包时分别核对层数、图案名称和完整只数。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {type FoldStrip,stripWork} from './book-math-fold-strip.ts';
export const foldStripTool=z.strictObject({kind:z.literal('foldStrip'),folds:z.int().min(1).max(4)});
export function foldStripProblem(t:FoldStrip,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=stripWork(t);
  if(blanks.length!==3||demo.join('|')!==w.demo.join('|')||blanks.some((b,i)=>keys[i].join()!==w.keys[i]||
    (i===1?b.kind!=='choice'||b.many:b.kind!=='digits')))return '请核对对折次数、层数和完整的剪纸图案';
}
