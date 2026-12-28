/** 方格六边形不指定唯一步骤。折纸中的同形三角形只问一块的面积，再问还露在外面的颜色。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {areaTasks,paperAreaWork,type PaperArea} from './book-math-paper-area.ts';
export const paperAreaTool=z.strictObject({kind:z.literal('paperArea'),task:z.enum(areaTasks)});
export function paperAreaProblem(t:PaperArea,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=paperAreaWork(t.task);
  if(blanks.length!==a.keys.length||a.demo.join('|')!==demo.join('|')||blanks.some((b,i)=>
    keys[i].join()!==a.keys[i]||b.kind!=='decimalKeys'||b.suffix!=='平方厘米'||b.mode!=='等值'))
    return '核对按平方厘米计算的各块面积以及分割、剪去或覆盖的部分';
}
