/** 射线端点可以取交点或对角的顶点。穷举后还要检查四个合成直角、四个跨越两小块的大三角形。 */
import assert from 'node:assert/strict';
import {angleTypes,figureAt,rectWork} from '../src/schema/legacy-math/rectangle-count.ts';
import {rectangleCountProblem} from '../src/schema/legacy-math/rectangle-count-source.ts';
const blanks=['角','三角形'].map(label=>({kind:'digits' as const,label}));
for(const [i,angle] of angleTypes.entries()){
  const t={kind:'rectangleCount' as const,angle};
  const {angles,triangles,demo}=rectWork(t);
  const x=[10,2,4][i],y=[2,2,4][i];
  assert.deepEqual([angles.length,triangles.length],[x,y]);
  assert.equal(rectangleCountProblem(t,blanks,demo,[[String(x)],[String(y)]]),undefined);
  assert.ok(rectangleCountProblem(t,blanks,demo,[['0'],[String(y)]]));
  assert.equal(angles.filter(f=>f.points[1]===4).length,i===2?0:2);
  assert.ok(triangles.every(f=>f.points.includes(4)===(i!==2)));
  for(const f of [...angles,...triangles]){
    assert.deepEqual(figureAt(f.triangle,f.points.slice().reverse()),f);
  }
}
assert.deepEqual(figureAt(false,[1,0,2]),figureAt(false,[4,0,1]));
assert.notDeepEqual(figureAt(true,[1,0,2]),figureAt(true,[4,0,1]));
for(const s of [[1,3,4],[4,0,2],[1,2,2],[-1,1,2],[3,4]]){
  for(const triangle of [true,false])assert.equal(figureAt(triangle,s),undefined);
}
