/** 两格依次对应角、三角形。保证动画和独立作答依据同一幅非正方形的长方形。 */
import {z} from 'zod';
import {angleTypes,rectWork,type RectangleCount} from './book-math-rectangle-count.ts';
import type {MathBlank} from './book-math-lesson.ts';
export const rectangleCountTool=z.strictObject({kind:z.literal('rectangleCount'),angle:z.enum(angleTypes)});
export function rectangleCountProblem(t:RectangleCount,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=rectWork(t);
  if(blanks.length!==2||blanks.some(b=>b.kind!=='digits')||keys[0].join()!==String(w.angles.length)||
    keys[1].join()!==String(w.triangles.length)||demo.join('|')!==w.demo.join('|'))return '按图分别检查角和三角形，每种看点顺序只数一次';
}
