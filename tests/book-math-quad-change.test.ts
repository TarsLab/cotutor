/** 实测各滑杆全程。每根棒长不变，纸片转动后外缘正好闭合，遮纸右侧在两种情形下保持相同。 */
import assert from 'node:assert/strict';
import {rods,stickPoints,firstTrap,rotateAround,crossing,cornersAt,hiddenAt,clipping} from '../src/schema/legacy-math/quad-change.ts';
import {between} from '../src/schema/legacy-math/straight.ts';
import {quadFacts} from '../src/schema/legacy-math/quad.ts';
import {vertices} from '../src/schema/legacy-math/polygon.ts';
import type {Point} from '../src/schema/book-lesson-story.ts';

const lengths=(ps:Point[])=>ps.map((a,i)=>between(a,ps[(i+1)%4])).sort((a,b)=>a-b);
for(const mode of rods)for(const together of [true,false]){
  const first=lengths(stickPoints(mode,0));
  for(let i=0;i<=100;i++){
    const ps=stickPoints(mode,i/100,together);
    assert.equal(vertices(ps)?.length,4);
    assert.ok(lengths(ps).every((n,j)=>Math.abs(n-first[j])<1e-6));
  }
}
for(const right of [true,false]){
  const ps=firstTrap(right),[a,b,c,d]=ps;
  const [p,q,r,s]=ps.map(v=>rotateAround(v,Math.PI).map(Math.round) as Point);
  assert.deepEqual(q,c);assert.deepEqual(r,b);
  assert.equal(quadFacts([a,s,p,d]).name,right?'长方形':'平行四边形');
}
assert.deepEqual([1,3,4].map(n=>quadFacts(cornersAt(n)).name),['一般梯形','直角梯形','平行四边形']);
assert.deepEqual([0,2].map(n=>quadFacts(hiddenAt(n)).pairs),[2,1]);
for(const tri of [true,false])for(let i=0;i<=100;i++) {
  const {common,first,second}=crossing(tri,(tri?1:-1)*i/5);
  assert.equal(common.length,4);
  const other=clipping(second,first);
  assert.ok(common.every(p=>other.some(q=>between(q,p)<1e-6)));
}
console.log('小棒长度、叠纸区域、拼接、移点与遮挡通过');
