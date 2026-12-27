/** 按方格中的实际顶点核对每段距离。轴上的点自身重合，不要求描述长度为零的线段方向。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {treeWork,twigs,type AxisDistance} from './book-math-axis-distance.ts';
export const axisDistanceTool=z.strictObject({kind:z.literal('axisDistance'),site:z.enum(twigs)});
export function axisDistanceProblem(t:AxisDistance,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=treeWork(t);
  if(blanks.length!==w.keys.length||demo.join('|')!==w.demo.join('|')||blanks.some((b,i)=>
    keys[i].join()!==w.keys[i]||(i===3?b.kind!=='choice'||b.many:b.kind!=='digits')))
    return '请分别核对左右到轴与两点间的格数，以及连线和轴的位置关系';
}
