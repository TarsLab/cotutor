/** 按原始记录核对分段表，覆盖边界、空栏、同值及同一个成绩按两组不同标准查表。 */
import assert from 'node:assert/strict';
import { binIndex,binCounts,combinedCounts,limitsOf,type Frequency } from '../src/schema/legacy-math/frequency.ts';
import { frequencyProblem,frequencyTool } from '../src/schema/legacy-math/frequency-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
const left={name:'甲',limits:[38,108,124],data:[108]};
const right={name:'乙',limits:[33,103,115],data:[108]};
const names=['甲等','乙等','丙等','丁等'];
const t:Frequency={kind:'frequency',groups:[left,right],names,ask:'查等级'};
const choice={kind:'choice' as const,label:'等级',choices:names};
const num={kind:'digits' as const,label:'人数'};
assert.ok(frequencyTool.safeParse(t).success);
assert.equal(frequencyProblem(t,[choice,choice],[['乙等'],['丙等']]),undefined);
assert.ok(frequencyProblem(t,[choice,choice],[['乙等'],['乙等']]));
assert.deepEqual(limitsOf(right),['0～33','34～103','104～115','116及以上']);
for(const g of [left,right]){
  for(const [i,x] of g.limits.entries()){
    assert.equal(binIndex(t,g,x),i);
    assert.equal(binIndex(t,g,x+1),i+1);
  }
}
const a={...left,data:[39,39,125,110,120]},b={...right,data:[0,108,100,110,116]};
const all:Frequency={...t,groups:[a,b],ask:'合计'};
assert.deepEqual(binCounts(all,a),[0,2,2,1]);
assert.deepEqual(combinedCounts(all),[1,3,4,2]);
assert.equal(frequencyProblem(all,Array(4).fill(num),[['1'],['3'],['4'],['2']]),undefined);
assert.equal(frequencyProblem({...all,ask:'最多和首项'},[choice,num],[['丙等'],['1']]),undefined);
const data={name:'阅读',limits:[30,60],data:[0,30,31,31,60,61]};
const reading:Frequency={kind:'frequency',ask:'分组',groups:[data]};
assert.ok(frequencyTool.safeParse(reading).success);
assert.deepEqual(binCounts(reading,data),[2,3,1]);
const kinds={name:'类别',data:['低','低','高']};
const sorting:Frequency={...reading,groups:[kinds],names:['低','中','高']};
assert.deepEqual(binCounts(sorting,kinds),[2,0,1]);
assert.ok(frequencyTool.safeParse(sorting).success);
for(const bad of [{...all,names:undefined},{...reading,groups:[kinds]},{...sorting,names:['低','中']},
  {...sorting,groups:[{...kinds,ids:[1,1,3]}]},{...reading,groups:[{...data,limits:[10,10]}]}])
  assert.ok(!frequencyTool.safeParse(bad).success);
for(const tool of [t,all,reading,sorting]){
  const frames=mathDrawing({tool,blanks:[],prompt:'比较',lines:1}).frames;
  assert.equal(frames.length,1+(tool===t?2:tool===all?4:3));
}
console.log('按每组分界计数，相同记录分别计数，空栏填零');
