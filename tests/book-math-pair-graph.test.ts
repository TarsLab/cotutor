/** 逐点画线和一次列举所得的无向线段相同。多边形首尾也相邻，三角形没有对角线。 */
import assert from 'node:assert/strict';
import {graphPairs,graphAnswer,pairKey,pairTasks,type PairGraph} from '../src/schema/legacy-math/pair-graph.ts';
import {pairGraphProblem} from '../src/schema/legacy-math/pair-graph-source.ts';
import {letterValue} from '../src/schema/legacy-math/letters.ts';
for(const task of pairTasks){
  const t:PairGraph={kind:'pairGraph',task};
  const {keys,demo}=graphAnswer(t);
  const b=keys.map(k=>/^\d+$/.test(k)?{kind:'digits' as const,label:'数'}:{kind:'letterKeys' as const,label:'式子',letters:'na',mode:'等值' as const});
  assert.ok(!pairGraphProblem(t,b,demo,keys.map(k=>[k])));
  assert.ok(pairGraphProblem(t,b,demo,keys.map(k=>[k+'1'])));
  for(let n=task==='单循环'?2:3;n<=10;n++){
    const full=graphPairs(t,n);
    const singles=Array.from({length:n},(_,i)=>graphPairs(t,n,i));
    assert.equal(full.length*2,singles.flat().length);
    assert.deepEqual(new Set(full.map(pairKey)),new Set(singles.flat().map(pairKey)));
    assert.equal(letterValue(keys.at(-1)!,{a:n,n}),task==='同一顶点'?singles[0].length:full.length);
    assert.ok(singles.every(row=>row.length===n-(task==='单循环'?1:3)));
  }
}
assert.equal(pairKey([3,5]),pairKey([5,3]));
