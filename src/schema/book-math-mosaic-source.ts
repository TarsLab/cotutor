/** 拼板示范与核对共用几何条件，四连方可以重复，七巧板恰好各用一次。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { kits,mosaicSteps,tileInk,tileMark,type Mosaic } from './book-math-mosaic.ts';
const kit=z.enum(kits);
export const mosaicTool=z.strictObject({
  kind:z.literal('mosaic'),kit, sides:z.union([z.literal(5),z.literal(6)]).optional(),pattern:z.int().min(0).max(4).optional(),
}).refine(t=>(t.kit==='七巧板')===(t.sides!==undefined) && (t.kit==='小方块')===(t.pattern!==undefined),
'七巧板按外边条数选示范，小方块按形状选示范');
export const mosaicShape={kind:z.literal('mosaicTiles'),kit};
export function mosaicProblem(t:Mosaic,blanks:MathBlank[],keys:string[][]) {
  const expected=t.kit==='七巧板'?t.sides+'条边':t.kit==='小方块'?'四连方':'铺满';
  if(tileMark({kind:'mosaicTiles',kit:t.kit,label:'拼板'},tileInk(mosaicSteps(t)))!==expected)return '示范与外边、格数不符';
  for(const [i,b]of blanks.entries())if(b.kind==='mosaicTiles'&&
    (b.kit!==t.kit||keys[i].length!==1||keys[i][0]!==expected))return '核对拼板请按外轮廓验收';
}
