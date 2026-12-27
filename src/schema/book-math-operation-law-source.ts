/** 题稿中给出的运算律例子需能直接验算。举例用的示范只在老师侧作参考，各格合在一起检查。 */
import {z} from 'zod';
import {reduceExpression} from './book-math-order.ts';
import type {MathBlank} from './book-math-lesson.ts';
import {lawWork,type OperationLaw} from './book-math-operation-law.ts';
export const operationLawTool=z.strictObject({kind:z.literal('operationLaw'),
  law:z.enum(['加法交换律','乘法交换律','加法结合律','乘法结合律','乘法分配律','左分配','连减','连除']),
  numbers:z.array(z.int().min(0).max(9999)).min(2).max(3).optional(),other:z.literal(true).optional(),reverse:z.literal(true).optional(),
}).refine(t=>t.numbers?!t.other&&t.numbers.length===(t.law.endsWith('交换律')?2:3):t.law!=='左分配'&&t.law!=='乘法分配律',
  '举例填交换、结合、连减或连除的等式，已知式按项数给定');
export function operationLawProblem(t:OperationLaw,blanks:MathBlank[],demo:string[],keys:string[][],paired:boolean){
  const {first,last,values}=lawWork(t);
  const a=reduceExpression(first),b=reduceExpression(last);
  if(!a||a.result!==b?.result||demo[0]!==first+'＝'+last||paired)return '请核对运算律两边和对应项';
  if(!t.numbers){
    if(blanks.length!==values.length||blanks.some((f,i)=>f.kind!=='digits'||keys[i].join()!==String(values[i])))
      return '运算律举例应按两边从左到右依次给出示范数';
    return;
  }
  if(blanks.some((f,i)=>{
    const answers=keys[i];
    if(f.kind==='expression')return !answers.length||answers.some(s=>s!==last&&s!==last+'='+a.result);
    if(answers.length!==1)return true;
    if(f.kind==='digits')return answers[0]!==String(a.result);
    return f.kind!=='choice'||!['＝',t.law==='左分配'?'乘法分配律':t.law].includes(answers[0]);
  }))return '比较、变换后的算式、得数或运算律的名称与示范不符';
}
