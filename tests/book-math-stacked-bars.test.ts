/** 上段的高度必须只随该段的数值变化。逐年复核两个部分与总额，越界的合计不能制包。 */
import assert from 'node:assert/strict';
import {stackWork,type StackedBars} from '../src/schema/legacy-math/stacked-bars.ts';
import {stackedBarsProblem,stackedBarsTool} from '../src/schema/legacy-math/stacked-bars-source.ts';
const t:StackedBars={kind:'stackedBars',step:50000,column:4,rows:[
  [2017,153309,124790],[2018,164129,140881],[2019,172374,143254],[2020,179279,142936],[2021,217287,173634]]};
for(const [column,[,a,b]] of t.rows.entries()){
  const tool=stackedBarsTool.parse({...t,column});
  const {y,total,keys,demo}=stackWork(tool);
  assert.equal(total,[278099,305010,315628,322215,390921][column]);
  assert.ok(Math.abs((y(a)-y(total))-(y(0)-y(b)))<1e-8);
  const fields=keys.map(()=>({kind:'digits' as const,label:'填数'}));
  assert.equal(stackedBarsProblem(tool,fields,demo,keys.map(k=>[k])),undefined);
  assert.ok(stackedBarsProblem(tool,fields,demo,[[String(b)],[String(a)],[String(total)]]));
}
assert.equal(stackedBarsTool.safeParse({...t,step:40000}).success,false);
