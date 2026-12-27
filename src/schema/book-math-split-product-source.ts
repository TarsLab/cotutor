/** 拆分题只给原数和共同因数。纸面换一个切点仍能作答，示范行的两个部分积和总数需要彼此吻合。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {splitWork,type SplitProduct} from './book-math-split-product.ts';
const whole=z.int().min(11).max(999);
export const factorCutShape={kind:z.literal('factorCut'),whole};
export const splitProductTool=z.strictObject({kind:z.literal('splitProduct'),whole,
  times:z.int().min(1).max(999),reverse:z.literal(true).optional()});
export function splitProductProblem(t:SplitProduct,blanks:MathBlank[],demo:string[],keys:string[][]){
  const work=splitWork(t),cut=blanks[0];
  if(blanks.length!==4||cut.kind!=='factorCut'||cut.whole!==t.whole||blanks.slice(1).some(b=>b.kind!=='digits')||
    demo.join('|')!==work.demo.join('|')||work.keys.some((v,i)=>keys[i].join()!==v))return '请核对拆开的两段、它们的积和合起来的结果';
}
