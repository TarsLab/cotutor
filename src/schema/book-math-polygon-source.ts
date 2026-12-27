/** 题图必须由封闭线段围成，点阵和方格还要留得下指定的画法。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { between } from './book-math-straight.ts';
import { onBoard, outlineMark, polygonPlot, rectangleSize, vertices, type Polygon } from './book-math-polygon.ts';

const n=z.int().min(0).max(1000);
export const polygonTool=z.strictObject({kind:z.literal('polygon'),
  mode:z.enum(['数边','对边','方格','点阵']),points:z.array(z.tuple([n,n])).min(3).max(12),
}).refine(t=>vertices(t.points)?.length===t.points.length &&
  (t.mode!=='对边'||!!rectangleSize(t.points)) &&
  (!polygonPlot(t).grid || t.points.every(onBoard)) &&
  polygonPlot(t).points.every((p,i,ps)=>ps.slice(0,i).every(q=>between(p,q)>=38)),
  '顶点应清楚分开，边不交叉。比对边用长方形或正方形，画图的点要在方格内');
export const outlineShape={kind:z.literal('outline'),task:z.enum(['长宽','不同图形'])};
export function polygonProblem(t:Polygon,blanks:MathBlank[],keys:string[][]) {
  for(const [i,b]of blanks.entries()){
    const k=keys[i];
    if(b.kind==='outline'){
      const rect=b.task==='长宽', size=rectangleSize(t.points);
      if(rect && (t.mode!=='方格'||!size?.every(Number.isInteger)) || !rect&&t.mode!=='点阵' ||
        k.length!==1 || k[0] !== (rect?outlineMark(b,[[...t.points,t.points[0]]]):'两种多边形'))return '点阵图要求两种不同的多边形，方格图按长宽核对';
    }
    if(t.mode==='数边'&&b.kind==='digits'&& (k.length!==1||k[0]!==String(t.points.length)))
      return '逐边计数应与顶点数相等';
  }
}
