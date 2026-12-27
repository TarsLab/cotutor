/** 开区间逐个列数。合圈题接在两个对应的原格后，取两组数共有的部分。 */
import { z } from 'zod';
import type { MathBlank,MathPart } from './book-math-lesson.ts';
import { inside,integerSummary,ringZones,type IntegerRings,type Span } from './book-math-integer-rings.ts';

const n=z.int().min(1).max(99);
const span={lo:n,hi:n};
const fits=(s:Span)=>s.hi-s.lo>=3&&s.hi-s.lo<=20;
export const integerRingsTool=z.strictObject({
  kind:z.literal('integerRings'),...span,other:z.strictObject(span).optional(),
}).refine(t=>fits(t)&&(!t.other||fits(t.other)&&t.lo<t.other.lo&&t.hi<t.other.hi&&t.hi>t.other.lo+1),
  '每组至多十九个整数，合圈时从左到右有一段相同的数');
export const integersShape={kind:z.literal('integers'),...span};
const matches=(b:MathBlank|undefined,t:Span)=>b?.kind==='integers'&&b.lo===t.lo&&b.hi===t.hi;
export function integerRingsProblem(t:IntegerRings,blanks:MathBlank[],keys:string[][],before:MathPart[]){
  const b=blanks[0],ns=inside(t);
  if(blanks.length!==1||keys[0].length!==1)return '每圈只需一格';
  if(!t.other)return matches(b,t)&&keys[0][0]===integerSummary(ns)?undefined:'填入两个界限之间的全部整数，不含端点';
  if(!matches(before.at(-2)?.blanks[0],t)||!matches(before.at(-1)?.blanks[0],t.other))
    return '请先按顺序画两个整数圈，再合圈';
  if(b.kind!=='digits'||keys[0][0]!==String(ringZones(ns,inside(t.other))[1].length))
    return '重叠个数要和两圈都有的整数相符';
}
