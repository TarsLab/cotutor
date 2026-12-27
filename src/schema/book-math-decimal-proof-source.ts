/** 编稿按同一段的分米、厘米、毫米数或同面积的条数和格数核验，比较符号另落在原格。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {proofRows,type DecimalProof} from './book-math-decimal-proof.ts';
export const decimalProofTool=z.strictObject({kind:z.literal('decimalProof'),tenths:z.int().min(1).max(9),meter:z.boolean()});
export function decimalProofProblem(t:DecimalProof,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {line,rows}=proofRows(t);
  const last=blanks.at(-1);
  if(demo.join()!==line||blanks.length!==rows.length+1||last?.kind!=='choice'||last.many||
     keys.at(-1)?.join()!==(t.meter?'一样长':'＝')||
     rows.some(({n},i)=>blanks[i].kind!=='digits'||keys[i].join()!==String(n)))return '请按同一个整体核对每次的份数与最后的比较';
}
