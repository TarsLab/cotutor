/** 核对树图的四组观察点，树顶留在原处，不把两点之间六格误读成单点到轴六格。 */
import assert from 'node:assert/strict';
import {treeWork,twigs,treePair,halfTree} from '../src/schema/legacy-math/axis-distance.ts';
import {axisDistanceProblem} from '../src/schema/legacy-math/axis-distance-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(const p of halfTree)assert.deepEqual(treePair(treePair(p)),p);
for(const [i,site]of twigs.entries()){
  const tool={kind:'axisDistance' as const,site};
  const {a,b,distance,demo,keys}=treeWork(tool);
  assert.equal(distance,3-i);
  assert.equal(a[1],b[1]);
  assert.equal(b[0]-a[0],distance*2);
  const blanks=keys.map((_,j)=>j===3?{kind:'choice' as const,label:'关系',choices:['平行','垂直']}:{kind:'digits' as const,label:'格数'});
  assert.equal(axisDistanceProblem(tool,blanks,demo,keys.map(k=>[k])),undefined);
  assert.ok(axisDistanceProblem(tool,blanks,demo,keys.map(()=>['6'])));
  assert.equal(mathDrawing({tool,blanks,prompt:'数格',lines:demo.length}).frames.length,distance?5:3);
}
