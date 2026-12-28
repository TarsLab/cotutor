/** 校验整块铺满、换算方向和每一空的单位，连续换算要经过公顷。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {plotUnits,tilePlan,type AreaUnits} from './book-math-area-units.ts';
export const areaUnitsTool=z.strictObject({kind:z.literal('areaUnits'),count:z.number().int().positive().max(99999999),
  from:z.enum(['平方米','公顷','平方千米']),to:z.enum(plotUnits)}).refine((t):boolean=>!!tilePlan(t));
export function areaUnitsProblem(t:AreaUnits,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=tilePlan(t);
  if(!a||demo.join('|')!==a.demo.join('|')||blanks.length!==a.work.length||
    blanks.some((b,i)=>b.kind!=='decimalKeys'||b.suffix!==(i===a.work.length-1?a.suffix:'公顷')||keys[i].join()!==a.work[i]))
    return '核对每个大正方形里能铺的行数和列数、目标面积单位和换算结果';
}
