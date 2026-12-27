/** 接纳题面可选的全部有效估法，每行绑定乘数、估计结果、方向和情境结论。 */
import {z} from 'zod';
import {boundsFor,type BoundProduct} from './book-math-bound-product.ts';
import type {MathBlank} from './book-math-lesson.ts';
const n=z.int().min(10).max(9999);
export const boundProductTool=z.strictObject({
  kind:z.literal('boundProduct'),a:n,b:n,limit:z.int().min(1).max(99999999),
  scene:z.enum(['买东西','运货','乘车','录入'])
});
export function boundProductProblem(tool:BoundProduct,blanks:MathBlank[],demo:string[],keys:string[][],coupled=false) {
  const {routes,options,keys:expected,unit}=boundsFor(tool);
  if(!routes.length || demo.join('|')!==routes[0].demo.join('|')) return '估出的积和实际积的方向或比较依据不符';
  if(coupled!==(routes.length>1) || blanks.length!==5 || blanks.some((b,i)=>i===2?
      b.kind!=='digits'||b.suffix!==unit : b.kind!=='choice'||b.many||b.choices.join('|')!==options[i].join('|')) ||
      keys.some((k,i)=>k.join('|')!==expected[i].join('|'))) return '请配套保留所有能据此作判断的估法';
}
