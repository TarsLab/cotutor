/** 数量关系必须整除、分合不能得负数。关系式、横式和答数共用两个已知量。 */
import {z} from 'zod';
import {sameActionValues} from './book-math-actions.ts';
import {quantityWork,type Quantity} from './book-math-quantity.ts';
import type {MathBlank} from './book-math-lesson.ts';

const family=z.enum(['购物','行程','分合','加法','减法','乘法','除法']);
const number=z.int().min(1).max(999999).nullable();
const unit=z.string().trim().min(1).max(6).regex(/^[^\r\n]+$/);
export const termsShape={kind:z.literal('terms'),family};
export const quantityTool=z.strictObject({kind:z.literal('quantity'),family,
  known:z.tuple([number,number,number]),units:z.union([z.tuple([unit,unit,unit]),z.tuple([z.literal(''),z.literal(''),z.literal('')])]),
}).refine(t=>t.known.filter(v=>v===null).length===1,'给出两个已知量')
  .refine(t=>t.units[0]!==''||t.family.endsWith('法'),'应用题需给出三个数量的单位');
export function quantityProblem(t:Quantity,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const v=quantityWork(t), [head,mid]=blanks, last=blanks.at(-1);
  if(!Number.isInteger(v.result)||v.result<0||v.result>999999) return '数量关系应能算出非负整数';
  if(!sameActionValues(demo,v.demo)) return '示范的数量关系或单位有误';
  if(head?.kind!=='terms'||head.family!==t.family||head.label!==v.names[v.target]||
    !sameActionValues(keys[0],v.formulas)) return '拼数量关系要保留所有等价写法';
  if(blanks.length!==2&&!(blanks.length===3&&mid.kind==='expression'&&sameActionValues(keys[1],v.expressions)))
    return '数量关系的横式要能求出所问量';
  if(last?.kind!=='digits'||last.suffix!==(t.units[v.target]||undefined)||!sameActionValues(keys.at(-1)??[],[String(v.result)]))
    return '请检查数量关系的得数和单位';
}
