/** 题图必须由封闭线段围成，点阵和方格还要留得下指定的画法。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { between } from './book-math-straight.ts';
import { triangleTasks } from './book-math-triangle.ts';
import { twoOutlines, parallelPairs, onBoard, outlineMark, polygonPlot, rectangleSize, vertices, type Polygon } from './book-math-polygon.ts';

const n=z.int().min(0).max(1000);
export const polygonTool=z.strictObject({kind:z.literal('polygon'),
  mode:z.enum(['数边','对边','方格','点阵']),given:z.union([z.literal(2),z.literal(3)]).optional(),points:z.array(z.tuple([n,n])).min(3).max(12),
}).refine(t=>vertices(t.points)?.length===t.points.length &&
  (!t.given||t.mode==='方格'&&t.points.length===4) &&
  (t.mode!=='对边'||!!rectangleSize(t.points)) &&
  (!polygonPlot(t).grid || t.points.every(onBoard)) &&
  polygonPlot(t).points.every((p,i,ps)=>ps.slice(0,i).every(q=>between(p,q)>=38)),
  '顶点应清楚分开，边不交叉。比对边用长方形或正方形，画图的点要在方格内');
export const outlineShape={kind:z.literal('outline'),
  task:z.enum(['长宽','不同图形','两种平行四边形','平行四边形','梯形','四边形','照画',...triangleTasks]),
  sample:z.array(z.tuple([n,n])).min(3).max(12).optional(),
  given:z.array(z.tuple([n,n])).min(2).max(3).optional(),right:z.literal(true).optional()};
export function polygonProblem(t:Polygon,blanks:MathBlank[],keys:string[][]) {
  if(t.given&&!blanks.some(b=>b.kind==='outline'))return '补图请保留已画的边';
  for(const [i,b]of blanks.entries()){
    const k=keys[i];
    if(b.kind==='outline'){
      const two=twoOutlines(b.task),size=rectangleSize(t.points);
      if(k.length!==1||t.mode!==(two?'点阵':'方格')||b.given?.length!==t.given||
        b.given?.some((p,j)=>p.join()!==t.points[j].join())||b.right&&(!b.given||b.given.length!==2||
          b.given[0][0]!==b.given[1][0]||b.task!=='长宽'||!size||size[0]!==size[1]))
        return '核对方格作图的起始边、点阵和补画方向';
      if(b.task==='照画' ? !b.sample||t.given||b.sample.length!==t.points.length||
        !b.sample.every(onBoard)||vertices(b.sample)?.length!==b.sample.length : !!b.sample)
        return '照画要给出完整的方格样图，与示范形状、大小相同';
      if(b.task==='长宽'&&!size?.every(Number.isInteger))return '长宽须为整格数';
      if(b.task==='两种三角形'&&t.points.length!==3)return '点阵应示范三角形';
      if(b.task==='两种平行四边形'&&parallelPairs(t.points)!==2)return '点阵应示范平行四边形';
      const expected=b.task==='不同图形'?'两种多边形':two?b.task:outlineMark(b,[[...t.points,t.points[0]]]);
      if(!expected||k[0]!==expected||(!two&&b.task!=='长宽'&&expected!==b.task)||
        b.task==='长宽'&&expected!==size?.join('×'))return '画出的图形与给定边、种类或长宽不符';
    }
    if(t.mode==='数边'&&b.kind==='digits'&& (k.length!==1||k[0]!==String(t.points.length)))
      return '逐边计数应与顶点数相等';
  }
}
