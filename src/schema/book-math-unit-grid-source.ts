/** 先验两块纸的形状关系，再独立核对格数、比较结果和单位变化。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import type { UnitGrid } from './book-math-unit-grid.ts';
const side=z.int().min(2).max(8);
const grid=z.tuple([side,side]);
export const unitGridTool=z.strictObject({
  kind:z.literal('unitGrid'),mode:z.enum(['重叠','同一单位','换单位']),left:grid,right:grid,
}).refine(({mode,left:[a,b],right:[c,d]})=>mode==='换单位'?2*a===c&&2*b===d:
  mode==='重叠'?a>c&&b<d:a*b!==c*d,
  '重叠时两块纸分别向右、向下伸出，数格比较时面积不同，换小格时行列数都加倍');
export function unitGridProblem(t:UnitGrid,blanks:MathBlank[],keys:string[][]){
  const a=t.left[0]*t.left[1],b=t.right[0]*t.right[1];
  const values=t.mode==='重叠'?[]:t.mode==='同一单位'?[a,b,a>b?'1':'2',Math.abs(a-b)]:[a,b,4,'没变'];
  if(blanks.length!==values.length||values.some((v,i)=>blanks[i].kind!==(typeof v==='string'?'choice':'digits')||
      keys[i].length!==1||keys[i][0]!==String(v)))
    return '按行列核对两次格数，再比较面积或换算一大格里有几小格';
}
