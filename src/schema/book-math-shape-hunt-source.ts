/** 根据线网枚举图形，验算全部轮廓与个数。答卷只留点数和每圈的顶点数。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {huntDemo,maps,shapeSolutions,sides} from './book-math-shape-hunt.ts';
export const shapeLoopsShape={kind:z.literal('shapeLoops'),size:z.int().min(6).max(8),corners:z.union([z.literal(3),z.literal(4)])};
export type ShapeLoops=Extract<MathBlank,{kind:'shapeLoops'}>;
const shape=z.strictObject({kind:z.literal('shapeHunt'),map:z.enum(['两平行线','两方格','斜线网']),
  shape:z.enum(['三角形','平行四边形','梯形','长方形','正方形'])});
export type ShapeHunt=z.infer<typeof shape>;
export const shapeHuntTool=shape.refine(t=>shapeSolutions(t).length>=1&&shapeSolutions(t).length<=12,'请给含有所找图形的线网');
export function shapeHuntProblem(t:ShapeHunt,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const rows=shapeSolutions(t),[b,c]=blanks;
  if(blanks.length!==2||b.kind!=='shapeLoops'||b.size!==maps[t.map].ps.length||b.corners!==sides(t)||c.kind!=='digits'||
      keys[0].join()!==rows.join('、')||keys[1].join()!==String(rows.length))return '请按顶点取遍所找图形并核对个数';
  if(demo.join('|')!==huntDemo(t).join('|'))return '所找图形的示范不符';
}
