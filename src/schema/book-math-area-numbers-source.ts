/** 标注来自题目，计算只接受正数且有有限小数结果。单位和是否求面积一起核对。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {areaShapes,lengthUnits,areaViews,areaNumbersWork,type AreaNumbers} from './book-math-area-numbers.ts';
const number=z.string().regex(/^(0|[1-9]\d{0,6})(?:\.\d{1,4})?$/).refine(v=>+v>0);
export const areaNumbersTool=z.strictObject({kind:z.literal('areaNumbers'),name:z.enum(areaShapes),
  bottom:number.optional(),top:number.optional(),rise:number.optional(),area:number.optional(),
  unit:z.enum(lengthUnits),view:z.enum(areaViews).optional()}).refine((t):boolean=>!!areaNumbersWork(t));
export function areaNumbersProblem(t:AreaNumbers,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=areaNumbersWork(t),b=blanks[0];
  if(!a||blanks.length!==1||keys[0].join()!==a.value||demo.join('|')!==a.demo.join('|')||
    b.kind!=='decimalKeys'||b.suffix!==a.suffix)return '核对题图中底、高、面积的关系和单位';
}
