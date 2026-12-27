/** 从顶点画对角线，按实际边数核对三角形个数和角度。答卷只记录题给轮廓以及学生连的线。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {fanWork,type PolygonFan} from './book-math-polygon-fan.ts';
const sides=z.int().min(4).max(8);
export const diagonalsShape={kind:z.literal('diagonals'),sides};
export const polygonFanTool=z.strictObject({kind:z.literal('polygonFan'),sides,
  shape:z.enum(['四边形','梯形']).optional(),
  asks:z.array(z.enum(['边数','个数','内角和'])).min(1).max(3)
}).refine(t=>(!t.shape||t.sides===4)&&new Set(t.asks).size===t.asks.length,'请核对多边形的边数和作图后的问题');
export function polygonFanProblem(t:PolygonFan,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=fanWork(t);
  if(blanks.length!==w.keys.length||demo.join('|')!==w.demo.join('|')||
    blanks.some((b,i)=>keys[i].join()!==w.keys[i]||(i===0?b.kind!=='diagonals'||b.sides!==t.sides:b.kind!=='digits')))
    return '请按图形的边数核对分成的三角形个数与内角和';
}
