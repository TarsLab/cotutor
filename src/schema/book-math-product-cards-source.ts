/** 同一套数字必须贯穿两种入口，核对所有并列最大积的举例与顺序。 */
import {z} from 'zod';
import {cardCases,productLine,type ProductCards} from './book-math-product-cards.ts';
import type {MathBlank} from './book-math-lesson.ts';

const cards=z.string().regex(/^0[1-9]{4}$/).refine(s=>new Set(s).size===5);
export const productCardsTool=z.strictObject({kind:z.literal('productCards'),cards});
export const cardMaximumShape={kind:z.literal('cardMaximum'),cards};
export function productCardsProblem(tool:ProductCards,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const first=blanks[0];
  if (blanks.length!==1 || first.kind!=='cardMaximum' || first.cards!==tool.cards || keys[0].length!==1 || keys[0][0]!=='已选最大积')
    return '五张卡和最大积的核对方式不符';
  const expected=cardCases(tool.cards).top.map(productLine);
  if(demo.join('|')!==expected.join('|')) return '须展示所有能得到最大积的分组';
}
