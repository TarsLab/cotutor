/** 讲稿的补片与分片都要给实际尺寸的图形。面积和各块答案来自顶点复算，不在题设放结果。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {partColors,partMethods,piecesWork,outlineArea,type AreaParts} from './book-math-area-parts.ts';
const coord=z.number().min(-1000).max(1000);
const point=z.tuple([coord,coord]);
const shape=z.array(point).min(3).max(12).refine(p=>outlineArea(p)>0);
const short=z.string().trim().min(1).max(8);
const piece=z.strictObject({name:short,color:z.enum(partColors),faces:z.array(shape).min(1).max(5),cut:z.literal(true).optional()});
const guide=z.strictObject({from:point,to:point});
export const areaPartsTool=z.strictObject({kind:z.literal('areaParts'),method:z.enum(partMethods),
  pieces:z.array(piece).min(2).max(8),unit:z.enum(['平方米','平方厘米','平方单位']),guides:z.array(guide).max(10).optional()})
  .refine((t):boolean=>new Set(t.pieces.map(p=>p.name)).size===t.pieces.length&&!!piecesWork(t));
export function areaPartsProblem(t:AreaParts,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=piecesWork(t);
  if(!a||a.keys.length!==blanks.length||a.demo.join('|')!==demo.join('|')||blanks.some((b,i)=>
    b.kind!=='decimalKeys'||b.suffix!==t.unit||keys[i].join()!==a.keys[i]))return '核对分块的面积、添补的缺口和单位';
}
