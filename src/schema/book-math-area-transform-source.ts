/** 核对图形转化中底、高与份数的含义。单份剪拼的结论不能借用两份拼合的示范。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {transformTasks,areaChange,type AreaTransform} from './book-math-area-transform.ts';
export const areaTransformTool=z.strictObject({kind:z.literal('areaTransform'),task:z.enum(transformTasks)});
export function areaTransformProblem(t:AreaTransform,blanks:MathBlank[],demo:string[],keys:string[][]){
  const [data,lines]=areaChange(t.task);
  if(blanks.length!==data.length||demo.join('|')!==lines.join('|')||blanks.some((b,i)=>
    keys[i].join()!==data[i]||b.kind!==(data[i]==='2'?'digits':'choice')))
    return '对照图形的边和所用的份数，核对面积关系';
}
