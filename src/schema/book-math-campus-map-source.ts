/** 校园方向、局部角落、楼层和另一幅带编号的图分别校验。 */
import { sameMathValues } from './book-math-values.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {campusData} from './book-math-campus-map.ts';
const shape=z.strictObject({kind:z.literal('campusMap'),mode:z.enum(['方位','读图标','角落','教室']),
  n:z.int().min(0).max(7),site:z.string().trim().min(1).max(5).optional()});
export type CampusMap=z.infer<typeof shape>;
export const campusMapTool=shape.refine(t=>
  t.mode==='角落'?!!t.site&&t.n<=3:!t.site&&(t.mode==='方位'||(t.mode==='教室'?t.n===0:t.n>0&&t.n<=5)),'请区分校园方位、藏宝编号和建筑物局部');
export function campusMapProblem(t:CampusMap,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {names,i,demo:expected}=campusData(t);
  const [b]=blanks;
  if(!b||b.kind!=='choice'||b.many||!sameMathValues(names,b.choices)||keys[0].join()!==names[i])return '请按图中方向和编号标点';
  if(!sameMathValues(demo,expected))return '标记位置与题图不符';
}
