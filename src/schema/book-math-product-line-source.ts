/** 四个位置选项按课本顺序。防止演示用的两个因数重合或走出题设的开区间。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {lineValues,type ProductLine} from './book-math-product-line.ts';
export const productLineTool=z.strictObject({kind:z.literal('productLine'),a:z.int().min(1).max(8),b:z.int().min(2).max(9)})
  .refine(({a,b})=>a<b);
export function productLineProblem(t:ProductLine,blanks:MathBlank[],demo:string[],keys:string[][]){
  const r=lineValues(t.a,t.b),q=blanks[0];
  if(!r||r.demo.join()!==demo.join()||blanks.length!==1||q.kind!=='choice'||q.many||
    q.choices.join()!=='A,B,C,D'||keys[0].join()!=='C')return '核对两因数在零和一之间的位置、积和四幅数轴的次序';
}
