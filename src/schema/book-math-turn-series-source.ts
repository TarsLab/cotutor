/** 求相邻两图的转角，再外推一项，检验时针的整点和候选图的朝向。 */
import { sameMathValues } from './book-math-values.ts';
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { positiveTurn, turnAngle, type TurnSeries } from './book-math-turn-series.ts';

const angle=z.int().min(0).max(359);
export const turnTool=z.strictObject({
  kind:z.literal('turnSeries'),item:z.enum(['clock','quarter','triangle']),
  given:z.tuple([angle,angle,angle]),options:z.tuple([angle,angle,angle]).optional(),
}).refine(({item,given:[a,b,c],options})=>
  positiveTurn(b-a)===positiveTurn(c-b) && a!==b && (item==='clock'
    ? !options && [a,b,c].every(n=>n%30===0)
    : !!options && new Set(options).size===3),'给出三个等角度变化的朝向，整点钟只画时针，图形另给三个候选');
export function turnProblem(t:TurnSeries,blanks:MathBlank[],keys:string[][]) {
  const target=positiveTurn(turnAngle(t,3,1));
  const names=t.options?['左边','中间','右边']:Array.from({length:12},(_,i)=>String(i+1));
  const key=t.options?names[t.options.indexOf(target)]:String(target/30||12);
  const b=blanks[0];
  if(!key || blanks.length!==1 || b.kind!=='choice' || b.many || b.onPage || !sameMathValues(b.choices,names) ||
      keys[0]?.length!==1 || keys[0][0]!==key) return '补出下一幅图需要同方向、同角度再转一次';
}
