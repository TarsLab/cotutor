/** 三角形比较三组底高。平行四边形用半个图的面积与两条高反推邻边，不在题设里存边长。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {baseShapes,baseWork,type BaseHeights} from './book-math-base-heights.ts';
const size=z.string().regex(/^[1-9]\d{0,3}(?:\.\d{1,2})?$/).optional();
export const baseHeightsTool=z.strictObject({kind:z.literal('baseHeights'),name:z.enum(baseShapes),half:size,high:size,other:size})
  .refine((t):boolean=>!!baseWork(t));
export function baseHeightsProblem(t:BaseHeights,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=baseWork(t),para=t.name==='平行四边形';
  if(!a||blanks.length!==a.keys.length||a.demo.join('|')!==demo.join('|')||
    blanks.some((b,i)=>keys[i].join()!==a.keys[i]||(para?b.kind!=='decimalKeys'||b.suffix!=='米':b.kind!==(i?'choice':'digits'))))
    return '检查对应的高和底，整幅图和一半图形的面积不能混用';
}
