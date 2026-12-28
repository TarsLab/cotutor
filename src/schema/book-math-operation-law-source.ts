/** 题稿中给出的运算律例子需能直接验算。举例用的示范只在老师侧作参考，各格合在一起检查。 */
import {z} from 'zod';
import {decimalSteps} from './book-math-decimal-expression.ts';
import {columnWork} from './book-math-decimal-column.ts';
import {reduceExpression} from './book-math-order.ts';
import type {MathBlank} from './book-math-lesson.ts';
import {lawWork,type OperationLaw} from './book-math-operation-law.ts';
export const operationLawTool=z.strictObject({kind:z.literal('operationLaw'),
  law:z.enum(['加法交换律','乘法交换律','加法结合律','乘法结合律','乘法分配律','左分配','连减','连除']),
  decimal:z.literal(true).optional(),numbers:z.array(z.number().min(0).max(9999)).min(2).max(3).optional(),other:z.literal(true).optional(),reverse:z.literal(true).optional(),
}).refine(t=>t.decimal?(t.law==='加法交换律'||t.law==='加法结合律'||t.numbers&&['乘法交换律','乘法结合律','乘法分配律','左分配'].includes(t.law))&&!t.other&&
  (!t.numbers||t.numbers.some(n=>!Number.isInteger(n))&&t.numbers.every(v=>/^\d+(\.\d{1,3})?$/.test(String(v)))):
  !t.numbers||t.numbers.every(Number.isInteger),'小数乘法给定两个或三个乘数，小数加法还可自己举例，各数最多三位小数')
.refine(t=>t.numbers?!t.other&&t.numbers.length===(t.law.endsWith('交换律')?2:3):t.law!=='左分配'&&t.law!=='乘法分配律',
  '举例填交换、结合、连减或连除的等式，已知式按项数给定');
export function operationLawProblem(t:OperationLaw,blanks:MathBlank[],demo:string[],keys:string[][],paired:boolean){
  const {first,last,values}=lawWork(t);
  if(t.decimal&&t.numbers&&first.includes('×')){
    const value=decimalSteps(first)?.result;
    const law=t.law==='左分配'?'乘法分配律':t.law;
    if(!value||value!==decimalSteps(last)?.result||paired||demo.join('|')!==first+'＝'+last+'|两边都是'+value)
      return '小数乘法变换前后的算式和结果要相符';
    // 比较两边时各写一个数，再选关系与规律。按指定形式填空时只填右边各项。
    if(blanks.length===4&&blanks[2].kind==='choice'){
      const wanted=[value,value,'＝',law];
      if(blanks.some((b,i)=>keys[i].join()!==wanted[i]||
        (i<2?b.kind!=='decimalKeys'||b.mode!=='等值':b.kind!=='choice'||b.many)))return '核对两边得数、关系和运算律';
    }else{
      const wanted=last.match(/\d+(?:\.\d+)?/g)!;
      if(blanks.length!==wanted.length||blanks.some((b,i)=>b.kind!=='decimalKeys'||b.mode!=='等值'||keys[i].join()!==wanted[i]))
        return '请按变换后的顺序核对每一项';
    }
    return;
  }
  if(t.decimal){
    const sum=columnWork({values:values.slice(0,values.length/2).map(String),sign:'+'}).result;
    const wanted=t.numbers?[sum,sum,'＝',t.law]:[...values.map(String),sum];
    if(paired||demo.length!==2||demo[0]!==first+'＝'+last||demo[1]!=='和是'+sum||
      blanks.length!==wanted.length||blanks.some((b,i)=>keys[i].join()!==wanted[i]||
        (t.numbers&&i>=2?b.kind!=='choice'||b.many:b.kind!=='decimalKeys'||b.mode!=='等值')))
      return '小数加法要核对两个和、等式与规律，举例时把各项及得数一起写出';
    return;
  }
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
