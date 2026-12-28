/** 逆运算须能在小学的非负有限小数范围内完成，等式两边同除时除数非零。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {equalPanWork,panActions,type EqualPan} from './book-math-equal-pan.ts';
const quantity=z.string().regex(/^(?:0|[1-9]\d{0,3})(?:\.\d{1,2})?$/).refine(v=>+v>0);
export const equalPanTool=z.strictObject({kind:z.literal('equalPan'),letter:z.string().regex(/^[a-zA-Z]$/).optional(),
  op:z.enum(panActions),n:quantity,total:quantity}).refine((t):boolean=>(!!t.letter||t.total==='25')&&
    !!equalPanWork(t).value&&equalPanWork(t).value!.length<11);
export function equalPanProblem(t:EqualPan,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=equalPanWork(t);
  if(w.demo.join('|')!==demo.join('|')||blanks.length!==w.keys.length||blanks.some((b,i)=>
    keys[i].join()!==w.keys[i]||(t.letter&&i===0?b.kind!=='choice':b.kind!=='decimalKeys'||b.mode!=='等值')))
    return '核对等式两边所做的运算和化简后的结果';
}
