/** 数线要与课本刻度一致，两数比较时另留原题的符号格，防止只交了符号却没有标数。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {onTrack,trackPitch,trackResult,type DecimalTrack} from './book-math-decimal-track.ts';
const scale={end:z.union([z.literal(500),z.literal(40)]),values:z.array(z.string().regex(/^(?:0|[1-5])(?:\.\d{1,2})?$/)).min(2).max(4)};
export const scalePointsShape={kind:z.literal('scalePoints'),...scale};
export const decimalTrackTool=z.strictObject({kind:z.literal('decimalTrack'),...scale,compare:z.literal(true).optional()})
  .refine(t=>(!t.compare||t.values.length===2)&&new Set(t.values.map(onTrack)).size===t.values.length&&
    t.values.map(onTrack).every(n=>n>=0&&n<=t.end&&n%trackPitch(t)===0),'检查标数的位置、分度和比较的两个数');
export function decimalTrackProblem(t:DecimalTrack,blanks:MathBlank[],demo:string[],keys:string[][]){
  const [a,b]=blanks,r=trackResult(t);
  if(a?.kind!=='scalePoints'||a.end!==t.end||a.values.join()!==t.values.join()||keys[0].length!==1||
    keys[0][0]!==r.key||blanks.length!==(t.compare?2:1)||demo.join()!==r.demo||
    t.compare&&(b?.kind!=='choice'||b.many||keys[1].join()!==r.sign))
    return '请先在直线上标出每个数，比较时按题面次序读出符号';
}
