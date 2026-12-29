/** 图形按顶点验算。等边图用精确的等边构造，避免近似坐标在比较三边时被判成不等。 */
import { sameMathValues } from './book-math-values.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {triangleInfo} from './book-math-triangle.ts';
import {triangleTags,traits,type TriangleSort} from './book-math-triangle-sort.ts';
const v=z.int().min(0).max(1000),p=z.tuple([v,v]);
const shapeSpec=z.strictObject({
  kind:z.literal('triangleSort'),mode:z.enum(['按角','按边','角和边','读条件']),
  shape:z.union([z.enum(['正三角',...traits]),z.tuple([p,p,p])])
});
export type TriangleSortSpec=z.infer<typeof shapeSpec>;
export const triangleSortTool=shapeSpec.refine(t=>{
  if(typeof t.shape==='string')return (t.shape==='正三角')!==(t.mode==='读条件');
  if(!triangleInfo(t.shape)||t.mode==='读条件')return false;
  const {points}=triangleTags(t);
  return points.every(([x,y],i)=>points.slice(i+1).every(([a,b])=>Math.hypot(x-a,y-b)>50));
},'请按分类要求给出三角形的三个顶点或完整条件');
export function triangleSortProblem(t:TriangleSort,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {choices,many,line}=triangleTags(t),[b]=blanks;
  if(blanks.length!==1||b.kind!=='choice'||b.onPage||!!b.many!==many||!sameMathValues(b.choices,choices)||
    keys[0].join()!==line||demo.join()!==line)return '请核对条件、角的类型和相等的边，把一定符合的类别全部连上';
}
