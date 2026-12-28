/** 核对围角和整面铺放的结论，正五边形必须同时检验三块和四块。 */
import {z} from 'zod';
import {tileForms,tileAnswers,type TileProbe} from './book-math-tile-probe.ts';
import type {MathBlank} from './book-math-lesson.ts';
export const tileProbeTool=z.strictObject({kind:z.literal('tileProbe'),name:z.enum(tileForms)});
export function tileProbeProblem(t:TileProbe,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=tileAnswers(t);
  if(blanks.length!==a.keys.length||demo.join('|')!==a.demo.join('|')||
     blanks.some((b,i)=>keys[i].join()!==a.keys[i]||b.kind!==(/^\d+$/.test(a.keys[i])?'digits':'choice')))
    return '对照同一种形状，检查顶点的角、角度总和及能否无缝延伸';
}
