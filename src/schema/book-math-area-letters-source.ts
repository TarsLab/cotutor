/** 用同一图的两种表示核对简写和展开式。剪下的纸条只给长度，宽固定为三。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {areaTasks,areaRelations,type AreaLetters} from './book-math-area-letters.ts';
export const areaLettersTool=z.strictObject({kind:z.literal('areaLetters'),task:z.enum(areaTasks),
  length:z.string().regex(/^(?:[1-9]\d?(?:\.\d)?|x)$/).optional()}).refine(t=>(t.task==='剪纸')===!!t.length&&(!t.length||t.length==='x'||+t.length<=15));
export function areaLettersProblem(t:AreaLetters,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=areaRelations(t);
  if(blanks.length!==a.keys.length||a.demo.join('|')!==demo.join('|')||blanks.some((b,i)=>
    keys[i].join()!==a.keys[i]||b.kind!==(a.measure?'decimalKeys':/^[左右]/.test(a.keys[i])?'choice':'letterKeys')))
    return '核对边长、区块位置、周长与面积的含义';
}
