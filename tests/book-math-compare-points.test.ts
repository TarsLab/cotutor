/** 逐点核对整幅图，包括上边两点到轴距离不等的梯形。用角的平移距离检验屋顶格数。 */
import assert from 'node:assert/strict';
import {comparison,pairScenes} from '../src/schema/legacy-math/compare-points.ts';
import {comparePointsProblem} from '../src/schema/legacy-math/compare-points-source.ts';
for(const [i,scene] of pairScenes.entries()){
  const t={kind:'comparePoints' as const,scene},w=comparison(t),{contour,axis,gap,keys,demo}=w;
  assert.equal(keys.join(),['3,3','2,2','3,3,是','4,5,否','9'][i]);
  if(axis)assert.equal(contour.every(([x,y])=>contour.some(([u,v])=>u+x===2*axis&&y===v)),scene!=='梯形');
  else for(const [x] of contour)assert.ok(x+gap<=w.w);
  const blanks=keys.map((_,j)=>j===2?{kind:'choice' as const,label:'能否重合',choices:['是','否']}:{kind:'digits' as const,label:'距离'});
  assert.equal(comparePointsProblem(t,blanks,demo,keys.map(v=>[v])),undefined);
  assert.ok(comparePointsProblem(t,blanks,demo,keys.map(()=>['1'])));
  assert.ok(comparePointsProblem(t,blanks,[],keys.map(v=>[v])));
}
