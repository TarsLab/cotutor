/** 图中每格一平方单位。验算面积按方格数，周长按只被用到一次的边数。 */
import { z } from 'zod';
import { gridSquares,type AreaGrid } from './book-math-area-grid.ts';
import type { MathBlank } from './book-math-lesson.ts';
const row=z.string().regex(/^[01]{1,8}$/);
export const areaGridTool=z.strictObject({
  kind:z.literal('areaGrid'),pattern:z.array(row).min(1).max(6),tilt:z.literal(true).optional(),
  outline:z.literal(true).optional(),
}).refine(t=>t.pattern.some(s=>s.includes('1'))&&t.pattern.every(s=>s.length===t.pattern[0].length),
  '每排给相同数量的格位，至少有一个方格');
export function areaGridProblem(t:AreaGrid,blanks:MathBlank[],keys:string[][]){
  const {tiles,ring,boundary,side}=gridSquares(t);
  if(side<45||t.outline&&(side<65||ring.length!==boundary.length))
    return '数格图要留出点按的位置，描边时外沿连成一周';
  const expected=t.outline?[tiles.length,boundary.length]:[tiles.length];
  if(blanks.length!==expected.length||
    expected.some((n,i)=>blanks[i].kind!=='digits'||keys[i].length!==1||keys[i][0]!==String(n)))
    return '按方格数核对面积，再按外面的一圈核对周长';
}
