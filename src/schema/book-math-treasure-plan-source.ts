/** 开放任务只核对是否完成制图或交换，不能把老师示范作为唯一校园布局。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {mapDemo} from './book-math-treasure-plan.ts';
const mode=z.enum(['制图','交换']);
export const landmarksShape={kind:z.literal('landmarks'),mode};
const shape=z.strictObject({kind:z.literal('treasurePlan'),mode,copyFrom:z.string().regex(/^\d+-\d+(?:\.\d+)*$/).max(30).optional()});
export type TreasurePlan=z.infer<typeof shape>;
export const treasurePlanTool=shape.refine(t=>!t.copyFrom||t.mode==='交换','仅在交换时可以带入自己的制图稿');
export function treasurePlanProblem(t:TreasurePlan,blanks:MathBlank[],demo:string[],keys:string[][]){
  const [b]=blanks;
  if(blanks.length!==1||b.kind!=='landmarks'||b.mode!==t.mode||
    keys[0].join()!==(t.mode==='制图'?'已画藏宝图':'已对照两图'))return '按活动阶段记录制图与交换，不预设地点';
  if(demo.join('|')!==mapDemo(t.mode).join('|'))return '藏宝图示范与环节不符';
}
