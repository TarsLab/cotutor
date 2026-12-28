/** 按图计算两段距离，把判断题与只问格距的题分开检查。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {comparison,pairScenes,type ComparePoints} from './book-math-compare-points.ts';
export const comparePointsTool=z.strictObject({kind:z.literal('comparePoints'),scene:z.enum(pairScenes)});
export function comparePointsProblem(t:ComparePoints,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=comparison(t);
  if(blanks.length!==w.keys.length||w.demo.join('|')!==demo.join('|')||
    blanks.some((b,i)=>keys[i].join()!==w.keys[i]||b.kind!==(i===2?'choice':'digits')))
    return '核对两点到虚线的格距、整幅图的对称性或平移距离';
}
