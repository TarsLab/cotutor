/** 枚举两个端点核对所有三角形都被记了一次。整图只计一次，零面积的组合不计。 */
import assert from 'node:assert/strict';
import {countFan,type CountTriangles} from '../src/schema/legacy-math/count-triangles.ts';
import {countTrianglesProblem} from '../src/schema/legacy-math/count-triangles-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(const parts of [1,2,3,4]){
  const t:CountTriangles={kind:'countTriangles',parts};
  const {pts,from,pairs,groups,line}=countFan(t);
  assert.equal(pairs.length,[0,1,3,6,10][parts]);
  for(const [i,[x,y]] of pts.entries())for(const [j,[a,b]] of pts.entries()){
    if(j<=i)continue;
    assert.equal(pairs.filter(([p,q])=>p===i&&q===j).length,1);
    assert.ok(groups[j-i-1].some(([p,q])=>p===i&&q===j));
    assert.notEqual((a-from[0])*(y-from[1]),(b-from[1])*(x-from[0]));
  }
  const bs=[{kind:'digits' as const,label:'总数'}];
  assert.equal(countTrianglesProblem(t,bs,[line],[[String(pairs.length)]]),undefined);
  assert.ok(countTrianglesProblem(t,bs,[line],[['0']]));
  assert.equal(mathDrawing({tool:t,prompt:'数三角形',blanks:bs,lines:1}).frames.length,pairs.length+3);
}
console.log('按连续跨度列全三角形通过');
