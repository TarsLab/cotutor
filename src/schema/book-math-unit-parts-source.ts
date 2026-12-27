/** 按原图分母和箭头位置核对单位、分数与小数。米尺的局部放大最多容纳开始的二十小格。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {partWork,type UnitParts} from './book-math-unit-parts.ts';
export const unitPartsTool=z.strictObject({kind:z.literal('unitParts'),view:z.enum(['米尺','线段','十条','百格']),
  parts:z.union([z.literal(10),z.literal(100),z.literal(1000)]),amount:z.int().min(1).max(99),
  asks:z.array(z.enum(['份数','分数','小数'])).max(3)
}).refine(t=>t.amount<t.parts&&new Set(t.asks).size===t.asks.length&&
  (t.view==='米尺'?t.amount<=20:t.parts===(t.view==='百格'?100:10)),'核对份数、等分和图的种类');
export function unitPartsProblem(t:UnitParts,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {line,fraction,decimal}=partWork(t);
  if(demo.join()!==line||blanks.length!==t.asks.length||t.asks.some((ask,i)=>{
    const [kind,value]=ask==='份数'?['digits',String(t.amount)]:ask==='分数'?['fraction',fraction]:['decimalKeys',decimal];
    return blanks[i].kind!==kind||keys[i].join()!==value;
  }))return '请按同一个整体核对份数、分母和小数';
}
