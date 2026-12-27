/** 改写要按原题位数核对，数值相等仍不表示彻底化简或写够要求的位数。 */
import {z} from 'zod';
import {rewritten,rewriteWork,type DecimalRewrite} from './book-math-decimal-rewrite.ts';
import type {MathBlank} from './book-math-lesson.ts';
export const decimalRewriteTool=z.strictObject({
  kind:z.literal('decimalRewrite'),mode:z.enum(['化简','三位','两位','添零']),
  value:z.string().regex(/^(?:0|[1-9]\d{0,4})(?:\.\d{1,4})?$/)
}).refine(t=>!(t.mode==='添零'&&t.value==='0')&&!!rewritten(t.value,t.mode),'改写不应改变数值或引入不规范的前导零');
export function decimalRewriteProblem(t:DecimalRewrite,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {line,answer}=rewriteWork(t),[b]=blanks;
  if(demo.join()!==line||blanks.length!==1||keys[0].join()!==answer||
    (t.mode==='添零'?b.kind!=='choice'||b.many:b.kind!=='decimalKeys'||b.mode!=='原样'))
    return '请按题目指定的方式核对小数的写法或添零后的大小变化';
}
