/** 根据原式列出每种可行首步与中间值，示范只选其中一对。把配对、局部结果和最终结果一起核对。 */
import { sameMathValues } from './book-math-values.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {groupWork,regroupDemo,type Regroup} from './book-math-regroup.ts';
export const regroupTool=z.strictObject({kind:z.literal('regroup'),expression:z.string().max(40)
  .refine(s=>(groupWork(s)?.choices.length??0)>1,'请给三到五个可重组的加减项、因数或连续除数')});
export function regroupProblem(t:Regroup,blanks:MathBlank[],demo:string[],keys:string[][],paired:boolean){
  const {choices,pairs,best,total,digits}=groupWork(t.expression)!;
  const [p,b,c]=blanks;
  const numeric=(x:MathBlank)=>digits?x.kind==='expression'||x.kind==='decimalKeys'&&x.mode==='等值':x.kind==='digits';
  if(!paired||blanks.length!==3||p.kind!=='choice'||p.many||!sameMathValues(p.choices,choices)||
    !numeric(b)||!numeric(c)||b.kind!==c.kind||keys[0].length!==choices.length||keys[0][0]!==best.line||
    demo.join('|')!==regroupDemo(t.expression).join('|'))return '检查所选算式、这一步的数和最后得数';
  if(!choices.every(s=>keys[0].includes(s))||keys[0].some((s,i)=>keys[1][i]!==pairs.find(v=>v.line===s)?.value||
      keys[2][i]!==total))return '每种可行的首步都应配上相应的小计和总数';
}
