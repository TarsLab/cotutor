/** 验算花坛、净草坪面积和外圈栅栏。限制凹角和花坛尺寸，给平移动作留出距离。 */
import { z } from 'zod';
import { gardenMeasures,type Garden } from './book-math-garden.ts';
import type { MathBlank } from './book-math-lesson.ts';

const size=z.int().min(2).max(30);
export const gardenTool=z.strictObject({
  kind:z.literal('garden'),width:size,height:size,side:size,flower:size,ask:z.enum(['草坪','栅栏']),
}).refine(({width:w,height:h,side:s,flower:f})=>{
  const pitch=Math.min(472/(w+s-f),232/(h+s-f));
  return w>=h && pitch*Math.min(w-f,h-f,s-f,f)>=54;
},'正方形花坛要落在两地相叠的角，四周留出可见的草坪');
export function gardenProblem(t:Garden,blanks:MathBlank[],keys:string[][]){
  const {bed,grass,fence}=gardenMeasures(t);
  const expected=t.ask==='草坪'?[bed,grass]:[fence];
  if(blanks.length!==expected.length||expected.some((v,i)=>blanks[i].kind!=='digits'||
    keys[i].length!==1||keys[i][0]!==String(v)))return '核对花坛和净草坪面积，栅栏只沿外边走一周';
}
