/** 鸡兔同笼题只给题面的头脚数和作图起点。制包时用两种动物的脚数反推图和算式。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {cageDemo,cageValue,solveCage,cageColumns,cageTableDemo} from './book-math-cage.ts';

const heads=z.int().min(3).max(40);
const mode=z.enum(['全鸡','全兔','添脚','抬脚']);
export const cageTool=z.strictObject({kind:z.literal('cage'),heads,mode,feet:z.int().min(8).max(158)})
  .refine(t=>t.feet%2===0&&t.feet>t.heads*2&&t.feet<t.heads*4&&
    (t.mode!=='添脚'||t.feet>t.heads*2+2),'头数与脚数须能配成有鸡也有兔的图，添脚时至少还可添一双脚');
export type Cage=z.infer<typeof cageTool>;
export const legPairsShape={kind:z.literal('legPairs'),heads,mode};
export function cageProblem(t:Cage,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const b=blanks[0];
  if(blanks.length!==1||b.kind!=='legPairs'||b.heads!==t.heads||b.mode!==t.mode||
      keys[0].join()!==cageValue(t.heads,solveCage(t),t.mode==='抬脚'))
    return '请检查图中头数、鸡兔的只数与脚数';
  if(demo.join('|')!==cageDemo(t).join('|'))return '请依照换一只增减的脚数核对示范';
}

export const cageTableTool=z.strictObject({kind:z.literal('cageTable'),heads:z.int().min(3).max(8),
  first:z.int().min(1).max(7),columns:z.int().min(2).max(4)})
  .refine(t=>t.first<=t.heads-2&&t.first+1>=t.columns,'先列两种分配，从后面的一列接着填');
export type CageTable=z.infer<typeof cageTableTool>;
export function cageTableProblem(t:CageTable,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const cols=cageColumns(t);
  if(blanks.length!==2*t.columns||cols.some(({r,feet},i)=>
    blanks[2*i].kind!=='digits'||blanks[2*i+1].kind!=='digits'||keys[2*i].join()!==String(r)||keys[2*i+1].join()!==String(feet)))
    return '每一列按兔数、脚数的次序记录';
  if(demo.join('|')!==cageTableDemo(t).join('|'))return '列举时检查鸡、兔、脚是否在同一列';
}
