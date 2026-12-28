/** 格点图的任务、跟学示例与独立画板一致。表格的原空只接数据，不把图形示范写进孩子的画板。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {latticeTasks,latticeShows,latticeWork,type LatticeArea} from './book-math-lattice-area.ts';
const example=z.int().min(1).max(6).optional();
export const latticeAreaTool=z.strictObject({kind:z.literal('latticeArea'),task:z.enum([...latticeTasks,...latticeShows]),example})
  .refine(t=>(t.task==='验证')===!!t.example);
export const latticePathShape={kind:z.literal('latticePath'),task:z.enum(latticeTasks),example};
export function latticeAreaProblem(t:LatticeArea,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=latticeWork(t),drawing=latticeTasks.some(k=>k===t.task);
  if(blanks.length!==a.keys.length||demo.join('|')!==a.demo.join('|')||blanks.some((b,i)=>
    keys[i].join()!==a.keys[i]||(drawing&&!i?b.kind!=='latticePath'||b.task!==t.task||b.example!==t.example:
      b.kind!=='decimalKeys'||b.mode!=='等值')))return '核对分割或数点的示范图、画板和所选表格列';
}
