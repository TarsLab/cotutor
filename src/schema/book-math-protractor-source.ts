/** 量角、画角和旋转分类共用一套方向约定。制包时单独核对已知边、另一条边和读数。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { angleClass, protractorDemo, rayInk, rayMark, toward, type Protractor } from './book-math-protractor.ts';

const start=z.int().min(0).max(359);
export const protractorTool=z.strictObject({
  kind:z.literal('protractor'),mode:z.enum(['量角','读角','画角','转角']),start,
  opening:z.int().min(1).max(360),clockwise:z.literal(true).optional(),
  arm:z.int().min(35).max(95).optional()
});
export const rayShape={kind:z.literal('ray'),start};
export function protractorProblem(t:Protractor,blanks:MathBlank[],demo:string[],keys:string[][]) {
  if(t.opening>180 && t.mode!=='转角' || t.arm && t.mode!=='量角') return '量角器只读半圆，短边只用于量角';
  const nameOnly=t.mode==='转角' && blanks[0]?.kind==='choice' && demo[0]===angleClass(t.opening);
  if(demo.length!==1 || !nameOnly && demo[0]!==protractorDemo(t)) return '角的示范与扫过的度数不符';
  const b=blanks[0],key=keys[0];
  if(blanks.length!==1 || !key?.length) return '给每个角留一个独立答格';
  if(t.mode==='画角') {
    if(b.kind!=='ray' || b.start!==t.start || key.length!==1 || key[0]!==rayMark(b,rayInk(toward(t),true)))
      return '作图的起始边、旋转方向或张角不符';
  } else if(t.mode==='转角' && b.kind==='choice') {
    if(t.opening>180 && t.opening<360 || key.length!==1 || key[0]!==angleClass(t.opening) && !(b.suffix==='角' && key[0]===angleClass(t.opening)[0])) return '角的种类与转过的大小不符';
  } else if(b.kind!=='digits' || key[0]!==String(t.opening) ||
    key.slice(1).some(v=>t.mode!=='量角' || !/^\d+$/.test(v) || Math.abs(Number(v)-t.opening)!==1))
    return '读数与刻度不符，实测可另收相邻的一度';
}
