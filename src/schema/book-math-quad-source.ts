/** 分类按图而定。比边和剪拼用固定形状，孩子另填测量结果和解释。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {vertices} from './book-math-polygon.ts';
import {between} from './book-math-straight.ts';
import {quadFacts} from './book-math-quad.ts';

const point=z.tuple([z.int().min(90).max(690),z.int().min(40).max(300)]);
const shape=z.strictObject({
  kind:z.literal('quad'),mode:z.enum(['量长边','量斜边','转半圈','撕拼','拼邻角','折腰','拼尺','拼斜图','辨形']),
  points:z.array(point).length(4).optional()
});
export type Quad=z.infer<typeof shape>;
export const quadTool=shape.refine(t=>{
  if(t.mode!=='辨形')return !t.points;
  return !!t.points&&vertices(t.points)?.length===4&&t.points.every((p,i)=>between(p,t.points![(i+1)%4])>=65);
},'辨形请沿四边形的周界给四个顶点，其他操作用固定形状');
export function quadProblem(t:Quad,blanks:MathBlank[],demo:string[],keys:string[][]) {
  if(t.mode!=='辨形')return;
  const {pairs,name,mark}=quadFacts(t.points!);
  const b=blanks[0];
  if(blanks.length!==1||!b||(b.kind!=='digits'&&b.kind!=='choice'))return '辨形请填平行的组数、名称或做记号';
  const value=b.kind==='choice'?(b.choices.includes('不标')?mark:name):String(pairs);
  if(keys[0].join()!==value||!demo.join('').includes(name))return '按平行的组数、腰和直角验算图形';
}
