/** 重新按题中首尾和项数核对连法、每组值、整式组数和答案。不能把题面展示的组数当成整式组数。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {edgeKey} from './book-math-network.ts';
import {seriesWork,type PairSeries} from './book-math-pair-series.ts';

export const pairSeriesTool=z.strictObject({kind:z.literal('pairSeries'),
  form:z.enum(['连加','交替','原木']),step:z.int().min(1).max(9),count:z.int().min(10).max(100).multipleOf(2)
}).refine(t=>t.form!=='原木'||t.count===10&&t.step===1,'原木从一根排到十根');
export function pairSeriesProblem(t:PairSeries,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {starts,ends,group,pairs,total,demo:lines}=seriesWork(t);
  const graph=blanks[0],n=starts.length;
  if(blanks.length!==4||graph.kind!=='links'||graph.rule!=='match'||!graph.unique||graph.split!==n||
    graph.dots.map(d=>d.name).join()!==starts.concat(ends).join()||
    keys[0].join()!==edgeKey(starts.map((_,i)=>[i,2*n-1-i])))return '连线要用指定的各项组成等值的数对';
  if(lines.join('|')!==demo.join('|')||[group,pairs,total].some((v,i)=>blanks[i+1].kind!=='digits'||
    keys[i+1].join()!==String(v)))return '核对每组值、整列的组数和最后的计算结果';
}
