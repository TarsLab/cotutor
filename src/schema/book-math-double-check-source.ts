/** 验算的两个数由原式唯一确定。校对所有不同方法的有序对，排除重复验算和跨方法拼接。 */
import {z} from 'zod';
import {checkWork,type DoubleCheck} from './book-math-double-check.ts';
import type {MathBlank} from './book-math-lesson.ts';
const num=z.string().regex(/^(?:0|[1-9]\d{0,3})(?:\.\d{0,2}[1-9])?$/).refine(x=>Number(x)>0);
export const doubleCheckTool=z.strictObject({kind:z.literal('doubleCheck'),a:num,b:num,sign:z.enum(['+','−','×','÷'])})
  .refine(({a,b,sign})=>{
    if(a===b)return false;
    if(sign==='+'||sign==='−')return sign==='+'||+a>+b;
    return !a.includes('.')&&!b.includes('.')&&(sign==='×'?+a * +b<1000000:+a % +b===0);
  },'验算选两个不同的正数，乘除用整数且除法整除');
export function doubleCheckProblem(t:DoubleCheck,blanks:MathBlank[],demo:string[],keys:string[][],coupled:boolean){
  const w=checkWork(t),forms=w.attempts.map(([s])=>s);
  if(!coupled||blanks.length!==5||demo.join()!==w.demo.join()||blanks.some((b,i)=>
      (i%2?b.kind!=='choice'||b.many||b.choices.join()!==forms.join():b.kind!=='decimalKeys'||b.mode!=='等值')||
      keys[i].length!==w.ways.length||w.ways.some((row,j)=>row[i]!==keys[i][j])))
    return '请核对两种不同的验算式、计算结果和可交换的顺序';
}
