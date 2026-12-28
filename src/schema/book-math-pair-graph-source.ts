/** 检查单循环场数、一个顶点和所有顶点三个不同的口径。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {pairTasks,graphAnswer,type PairGraph} from './book-math-pair-graph.ts';
export const pairGraphTool=z.strictObject({kind:z.literal('pairGraph'),task:z.enum(pairTasks)});
export function pairGraphProblem(t:PairGraph,blanks:MathBlank[],demo:string[],keys:string[][]){
  const data=graphAnswer(t);
  if(blanks.length!==data.keys.length||data.demo.join('|')!==demo.join('|')||blanks.some((b,i)=>
    keys[i].join()!==data.keys[i]||b.kind!==(i===data.keys.length-1?'letterKeys':'digits')))
    return '按一条线的两个端点核对场数或对角线条数';
}
