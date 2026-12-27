/** 只收录垂足落在指定底边内部的画高题。题图与答卷须同向同底，垂足离端点太近时不便触控。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {heightPlot,type TriangleHeight} from './book-math-triangle-height.ts';
import {triangleInfo} from './book-math-triangle.ts';
const n=z.int().min(0).max(1000),p=z.tuple([n,n]);
const points=z.tuple([p,p,p]).refine(ps=>{
  if(!triangleInfo(ps))return false;
  const {length,ratio,height}=heightPlot({points:ps});
  return length>=235&&ratio>=.12&&ratio<=.88&&height>=92;
},'三角形顶点要分开，垂足应在指定的底边中间区域');
export const altitudeShape={kind:z.literal('altitude'),points};
export const triangleHeightTool=z.strictObject({kind:z.literal('triangleHeight'),points});
export function triangleHeightProblem(t:TriangleHeight,blanks:MathBlank[],demo:string[],keys:string[][]){
  const [b]=blanks;
  if(blanks.length!==1||b.kind!=='altitude'||b.points.flat().join()!==t.points.flat().join()||
    keys[0].join()!=='过对顶点且垂直于底'||demo.join()!=='从C向底AB作垂线段，标直角。')
    return '请从对顶点向指定的底边画高';
}
