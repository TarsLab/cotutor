/** 示范也走实际拼图判读，防止折边朝向错误。练习题只存板组与拼图要求。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {patternSets,patternTilesMark,patternWork,patternGoal,tileInk,type PatternBench} from './book-math-pattern-bench.ts';
const options={kit:z.enum(patternSets),another:z.literal(true).optional()};
export const patternBenchTool=z.strictObject({kind:z.literal('patternBench'),...options}).refine(t=>
  !t.another||!['花边','七巧板'].includes(t.kit));
export const patternTilesShape={kind:z.literal('patternTiles'),...options};
export function patternBenchProblem(t:PatternBench,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=patternWork(t),goal=patternGoal(t),[b]=blanks;
  if(w.demo.join('|')!==demo.join('|')||patternTilesMark(t,tileInk(w.stamps))!==goal||
    blanks.length!==1||b.kind!=='patternTiles'||t.kit!==b.kit||t.another!==b.another||keys[0].join()!==goal)
    return '请核对板号、拼图要求和示范的接缝';
}
