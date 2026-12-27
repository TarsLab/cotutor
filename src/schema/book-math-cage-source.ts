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

const tableSpec=z.strictObject({kind:z.literal('cageTable'),heads:z.int().min(3).max(8),
  first:z.int().min(1).max(7),columns:z.int().min(2).max(4),chickensGiven:z.int().min(2).max(8).optional()});
export type CageTable=z.infer<typeof tableSpec>;
export const cageTableTool=tableSpec.refine(t=>t.first<=t.heads-2&&t.first+1>=t.columns&&(t.chickensGiven??0)<=t.heads&&
    cageColumns(t).reduce((n,col)=>n+col.cells.length,0)<=9,'接着列举，每问补全至多九个空格');
export function cageTableProblem(t:CageTable,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const cells=cageColumns(t).flatMap(col=>col.cells);
  if(blanks.length!==cells.length||cells.some((v,i)=>blanks[i].kind!=='digits'||keys[i].join()!==String(v)))
    return '按列从上向下填写没有印出的鸡、兔和脚数';
  if(demo.join('|')!==cageTableDemo(t).join('|'))return '列举时检查鸡、兔、脚是否在同一列';
}
