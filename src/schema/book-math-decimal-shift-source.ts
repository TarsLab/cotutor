/** 由已知数倒推时只能问方向与变化倍数。连续运算按上一步的结果重算，分母和除数不可倒置。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {moveBetween,shiftedWork,type DecimalShift} from './book-math-decimal-shift.ts';
import {shiftDecimal} from './book-math-metric.ts';
const decimal=z.string().regex(/^(?:0|[1-9]\d{0,5})(?:\.\d{1,5})?$/).refine(v=>Number(v)>0&&v.length<=9);
export const decimalShiftTool=z.strictObject({kind:z.literal('decimalShift'),value:decimal,target:decimal.optional(),
  moves:z.array(z.int().min(-4).max(4).refine(n=>n!==0)).min(1).max(3).optional(),chain:z.literal(true).optional(),
  asks:z.array(z.enum(['方向','位数','因数','倍数','除数','分子','分母','运算'])).min(1).max(3).optional()
}).refine(t=>{
  if(t.moves){
    if(t.target||t.asks||t.chain&&t.moves.length===1)return false;
    let cur=t.value;
    return t.moves.every(n=>{
      cur=shiftDecimal(t.chain?cur:t.value,n);
      return cur.length<=10;
    });
  }
  if(!t.target||!t.asks||t.chain||new Set(t.asks).size!==t.asks.length)return false;
  const n=moveBetween(t.value,t.target);
  return !!n&&t.asks.every(v=>v==='因数'||v==='倍数'?n>0:['分子','分母','除数'].includes(v)?n<0:true);
},'请核对移动几位、是否接着算，以及倒推时的两个数');
export function decimalShiftProblem(t:DecimalShift,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {demo:lines,answers}=shiftedWork(t);
  if(lines.join()!==demo.join()||answers.length!==blanks.length||answers.some((v,i)=>{
    const b=blanks[i],a=t.asks?.[i];
    return (a==='方向'||a==='运算'?b.kind!=='choice'||b.many:a?b.kind!=='digits':b.kind!=='decimalKeys'||b.mode!=='等值')||
      keys[i].length!==1||keys[i][0]!==v;
  }))return '按移位顺序核对算式、因数或除数与小数结果';
}
