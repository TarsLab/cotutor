/** 编稿时逐格核对大单位的十等份和百等份，分母不随所取份数改变。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { unitsNumber,type DecimalUnits } from './book-math-decimal-units.ts';
export const decimalUnitsTool=z.strictObject({
  kind:z.literal('decimalUnits'),unit:z.enum(['米','分米','元']),parts:z.union([z.literal(10),z.literal(100)]),
  amount:z.int().positive().max(99),whole:z.int().positive().max(9).optional(),
  asks:z.array(z.enum(['份数','分子','分母','不足一','总量'])).max(9),
}).refine(t=>t.amount<t.parts&&(t.unit!=='分米'||t.parts===10),'所取份数要小于总份数，分米尺只分成十厘米');
export function decimalUnitsProblem(t:DecimalUnits,blanks:MathBlank[],keys:string[][]){
  if(t.asks.length!==blanks.length)return '要写清楚每个格子是哪一步';
  for(const [i,role] of t.asks.entries()){
    const decimal=role==='不足一'||role==='总量';
    const expected=decimal?unitsNumber(t,role==='总量'):String(role==='分母'?t.parts:t.amount);
    if(blanks[i].kind!==(decimal?'expression':'digits')||keys[i][0]!==expected||
      keys[i].some(v=>v!==expected&&(!decimal||!/^\d\.\d\d?$/.test(v)||Number(v)!==Number(expected))))
      return '请按等份总数与所取份数核对分子、分母及小数点的位置';
  }
}
