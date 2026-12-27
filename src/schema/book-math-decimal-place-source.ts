/** 数位表按原题保留末尾的零。合并计数只接受题面小数的最末一位，避免把截断的整数当成全部份数。 */
import {z} from 'zod';
import {placeExample,columnInfo,type DecimalPlace} from './book-math-decimal-place.ts';
import type {MathBlank} from './book-math-lesson.ts';
export const decimalPlaceTool=z.strictObject({
  kind:z.literal('decimalPlace'),value:z.string().regex(/^(?:0|[1-9]\d{0,4})\.\d{1,4}$/),
  focus:z.array(z.int().min(-4).max(4)).min(1).max(3),total:z.literal(true).optional(),
  asks:z.array(z.enum(['数位','单位','数字','表示','共有'])).max(3)
}).refine(t=>!!t.value.includes('.')&&new Set(t.focus).size===t.focus.length&&new Set(t.asks).size===t.asks.length&&
  t.focus.every(p=>columnInfo(t.value,p).digit!==undefined)&&
  (t.total?t.focus.length===1&&t.focus[0]===-t.value.split('.')[1].length&&t.asks.join()==='共有':!t.asks.includes('共有')),
  '请按题面已有的数位设问。合起来计数请用小数末位的计数单位');
export function decimalPlaceProblem(t:DecimalPlace,blanks:MathBlank[],demo:string[],keys:string[][]){
  const items=t.focus.map(p=>placeExample(t,p));
  if(items.map(i=>i.line).join()!==demo.join()||blanks.length!==t.asks.length*t.focus.length||
    items.flatMap(i=>i.answers).some((v,i)=>{
      const ask=t.asks[i%t.asks.length],b=blanks[i];
      return (ask==='单位'||ask==='数位'?b.kind!=='choice'||b.many:ask==='表示'?b.kind!=='decimalKeys'||b.mode!=='等值':
        b.kind!=='digits')||keys[i].join()!==v;
    }))return '请按目标数位核对数字、计数单位和表示的量';
}
