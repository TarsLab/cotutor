/** 按两次方向和中间有无展开，穷举可留下指定折痕的折法。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {creaseWork,foldWays,type Crease} from './book-math-crease.ts';
export const creaseTool=z.strictObject({kind:z.literal('crease'),paper:z.enum(['长方形','正方形'])});
export function creaseProblem(t:Crease,blanks:MathBlank[],demo:string[],keys:string[][],coupled=false) {
  const data=creaseWork(t);
  if(demo.join('|')!==data.demo.join('|'))return '请按演示顺序对折和展开';
  if(!coupled||blanks.length!==3||blanks.some((b,i)=>b.kind!=='choice'||b.many||
    b.choices.join()!==foldWays[i].join()||keys[i].join()!==data.keys[i].join()))return '折纸请收齐符合条件的三步选择';
}
