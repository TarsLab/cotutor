/** 圈数题先核对方阵、目标和示范的一组。独立操作只带题设，避免把圈法限制在一种。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {gridSample,gridText,type SumGrid} from './book-math-sum-grid.ts';

const field={numbers:z.array(z.int().min(0).max(999)).length(16),target:z.int().min(0).max(3996)};
export const sumGroupsShape={kind:z.literal('sumGroups'),...field};
export const sumGridTool=z.strictObject({kind:z.literal('sumGrid'),...field})
  .refine(t=>!!gridSample(t),'方阵中要能找到相邻的四格');
export function sumGridProblem(t:SumGrid,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const [b]=blanks,sample=gridSample(t);
  if(blanks.length!==1||b.kind!=='sumGroups'||b.target!==t.target||b.numbers.join()!==t.numbers.join()||
    keys[0].join()!=='相邻四数达标')return '请在同一张方阵中圈数并检查和';
  if(!sample||demo.join('|')!==gridText(t,sample)+'＝'+t.target)return '请核对示范圈到的四个数';
}
