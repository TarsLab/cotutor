/** 让数尺上的各标记分得开，续写题须按原数列的公差逐项验算。 */
import { z } from 'zod';
import { tickNumber,type DecimalLine } from './book-math-decimal-line.ts';
import type { MathBlank } from './book-math-lesson.ts';

const tick=z.int().min(0).max(99);
export const decimalLineTool=z.strictObject({
  kind:z.literal('decimalLine'),start:z.int().min(0).max(8),units:z.int().positive().max(5),unit:z.literal('米').optional(),
  ticks:z.array(tick).min(1).max(6),known:z.array(tick).min(2).max(6).optional(),
}).refine(t=>{
  const points=[...t.known??[],...t.ticks],distance=points[1]-points[0];
  return t.start+t.units<=9&&points[0]>=t.start*10&&points.at(-1)!<=(t.start+t.units)*10&&
    points.every((n,i)=>!i||n-points[i-1]>=t.units&&(!t.known||n-points[i-1]===distance));
},'数尺的箭头需依次排开，按规律接写时每次走的格数相同');
export function decimalLineProblem(t:DecimalLine,blanks:MathBlank[],keys:string[][]){
  if(blanks.length!==t.ticks.length||t.ticks.some((n,i)=>{
    const value=tickNumber(n);
    return blanks[i].kind!=='expression'||keys[i][0]!==value||keys[i].some(k=>k!==value&&k!==value+'0');
  }))return '从左往右对照箭头，用小数表示每个位置';
}
