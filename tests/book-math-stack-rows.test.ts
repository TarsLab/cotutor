/** 逐一取层将两堆拼靠。对比直接数每一层和利用配对数，逐对检查端面间距。 */
import assert from 'node:assert/strict';
import {stackCounts,stackDots,type StackRows} from '../src/schema/legacy-math/stack-rows.ts';
import {stackRowsProblem} from '../src/schema/legacy-math/stack-rows-source.ts';
for(let top=1;top<=6;top++)for(let layers=2;layers<=9;layers++){
  const t:StackRows={kind:'stackRows',top,layers};
  const {rows,paired,total,keys,demo}=stackCounts(t);
  assert.equal(rows.reduce((s,r)=>s+r[0],0),total);
  assert.ok(rows.every(([a,b])=>a+b===paired));
  for(const amount of [0,.5,1]){
    const {groups,scale}=stackDots(t,amount);
    const pts=groups.flat(2);
    assert.equal(pts.length,total*2);
    for(const [i,[x,y]] of pts.entries())for(const [u,v] of pts.slice(i+1))
      assert.ok(Math.hypot(u-x,v-y)>=scale-.0001);
  }
  const b=keys.map((_,i)=>({kind:'digits' as const,label:'数量',suffix:i===2?'层':'根'}));
  assert.ok(!stackRowsProblem(t,b,demo,keys.map(v=>[v])));
  assert.ok(stackRowsProblem(t,b,demo,keys.map(v=>[v+'0'])));
}
assert.deepEqual(stackCounts({kind:'stackRows',top:2,layers:5}).keys,['2','6','5','8','20']);
