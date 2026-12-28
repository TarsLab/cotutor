/** 示例按段数反算，补表的两种种法可以调行。只种一端的图允许左右互换，图、式和棵数必须相配。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {plantingWork,plantTasks,sites,relations,type Planting} from './book-math-planting.ts';
export const plantingTool=z.strictObject({kind:z.literal('planting'),task:z.enum(plantTasks),
  gaps:z.union([z.literal(3),z.literal(4)]).optional(),ends:z.enum(sites).optional()})
  .refine(t=>t.task==='试种'?!!t.gaps&&!!t.ends:!t.gaps&&!t.ends);
export const treeRowShape={kind:z.literal('treeRow'),places:z.union([z.literal(4),z.literal(5),z.literal(12)])};
export function plantingProblem(t:Planting,blanks:MathBlank[],demo:string[],keys:string[][],coupled=false){
  const a=plantingWork(t);
  const types=t.task==='补表'?['类型','图','关系','数','类型','图','关系','数']:
    t.task==='首行'?['关系','数']:t.task==='检验'?['数','段','条件']:
    t.task==='试种'||t.task==='池塘'?['图','数','数']:t.task==='锯木'?['段','数']:['数','数'];
  if(demo.join('|')!==a.demo.join('|')||JSON.stringify(keys)!==JSON.stringify(a.keys)||
    coupled!==(a.keys[0].length>1)||blanks.length!==types.length||
    blanks.some((b,i)=>{
      const k=types[i];
      if(k==='数')return b.kind!=='digits'&&(b.kind!=='decimalKeys'||b.mode!=='等值');
      if(k==='图')return b.kind!=='treeRow'||b.places!==a.keys[i][0].length;
      const choices=k==='关系'?relations:k==='类型'?sites:k==='段'?['棵数','段数','间距']:['路的宽度','两端的种法','树的高度'];
      return b.kind!=='choice'||b.many||!!b.onPage!==(k==='关系'||k==='类型')||b.choices.join()!==choices.join();
    }))return '核对两端的种法、图示、段数与棵数，补表时保留各种配套写法';
}
