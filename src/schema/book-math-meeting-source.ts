/** 线段图的份数、总路程和两个方向的步数必须对应。核对每次的位置和剩余时间。 */
import { z } from 'zod';
import { meetDemo, travel, type Meeting } from './book-math-meeting.ts';
import type { MathBlank } from './book-math-lesson.ts';

const parts=z.int().min(4).max(12);
export const tripShape={kind:z.literal('trip'),parts};
export const meetingTool=z.strictObject({
  kind:z.literal('meeting'),mode:z.enum(['已走','再走']),parts,
  left:z.int().min(1).max(5),right:z.int().min(1).max(5),
  km:z.int().min(1).max(999),minutes:z.int().min(1).max(60),
}).refine(t=>t.km%t.parts===0 && t.parts%(t.left+t.right)===0 &&
  [2,3].includes(t.parts/(t.left+t.right)),'路程应能等分，且在第二个或第三个时段末相遇');

export function meetingProblem(t:Meeting,fields:MathBlank[],demo:string[],keys:string[][]) {
  const data=travel(t);
  if(demo[0]!==meetDemo(t)) return '路程图的分数或时段数与题目不符';
  const same=(i:number,value:string|number)=>keys[i]?.length===1 && keys[i][0]===String(value);
  if(t.mode==='已走'){
    if(fields.length!==3 || fields[0].kind!=='fraction' || fields[1].kind!=='digits' || fields[2].kind!=='digits' ||
      keys[0]?.length!==data.fractions.length || !data.fractions.every(f=>keys[0].includes(f)) ||
      !same(1,data.per) || !same(2,data.distance)) return '两边已走的分数、每份或路程有误';
  }else if(fields.length!==2 || fields[0].kind!=='trip' || fields[0].parts!==t.parts || fields[1].kind!=='digits' ||
    !same(0,data.rows.slice(1).flat().join(',')) || !same(1,data.time))
    return '要从题图所示的时刻起，逐次记下两人的位置和再走的时间';
}
