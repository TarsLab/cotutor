/** 验证各形状所有过中心的候选线组合，尤其防止只核条数或把正六边形的两组轴都当成同一个斜向。 */
import assert from 'node:assert/strict';
import {axisWork,axisMarksMark,axesInk,type SymmetryAxes} from '../src/schema/legacy-math/symmetry-axes.ts';
import {symmetryAxesProblem} from '../src/schema/legacy-math/symmetry-axes-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(const [shape,expect] of [
  ['长方形',[0,2]],['正方形',[0,1,2,3]],['等边三角形',[0,2,4]],['正六边形',[0,1,2,3,4,5]],
  ['等腰三角形',[0]],['格上六边形',[0,2]],['风筝形',[0]],['四角星',[0,1,2,3]],['四条鱼',[0,1,2,3]],['直行标志',[0]],['警告标志',[0]],['双喜剪纸',[0]],['对开门',[0]],
] as const){
  const tool:SymmetryAxes={kind:'symmetryAxes',shape,count:true};
  const {n,keys,demo,lines}=axisWork(tool);
  assert.deepEqual(lines.map(([a])=>a),expect);
  const b={kind:'axisMarks' as const,label:'画折痕',directions:n};
  const blanks=[b,{kind:'digits' as const,label:'条数'}];
  assert.equal(symmetryAxesProblem(tool,blanks,demo,keys.map(k=>[k])),undefined);
  assert.ok(symmetryAxesProblem(tool,blanks,demo,[['0'],[keys[1]]]));
  assert.equal(mathDrawing({tool,blanks,lines:1,prompt:'画一画'}).frames.length,expect.length*2+2);
  for(let set=0;set<2**n;set++){
    const chosen=Array.from({length:n},(_,i)=>i).filter(i=>set&(1<<i));
    assert.equal(axisMarksMark(b,axesInk(chosen.reverse().map(a=>[a+n,a])))===keys[0],
      set===expect.reduce<number>((m,k)=>m|(1<<k),0));
  }
  assert.notEqual(axisMarksMark(b,axesInk([...lines,[0,1]])),keys[0]);
  for(const attempt of [[[0,1],[1,0]],[[0,n*2]],[[1,1]],[[2,3.5]]] as [number,number][][])
    assert.equal(axisMarksMark(b,axesInk(attempt)),undefined);
}

import {fishTurn} from '../src/schema/legacy-math/symmetry-axes.ts';
import {symmetryAxesTool} from '../src/schema/legacy-math/symmetry-axes-source.ts';
for(const target of [2,3,4] as const){
  const t=symmetryAxesTool.parse({kind:'symmetryAxes',shape:'四条鱼',target});
  const {choices,degrees,answer,demo}=fishTurn(target);
  const b={kind:'choice' as const,label:'转到哪里',choices};
  assert.equal(degrees,[90,180,-90][target-2]);
  assert.equal(symmetryAxesProblem(t,[b],demo,[[answer]]),undefined);
  assert.ok(symmetryAxesProblem(t,[b],demo,[[choices[(target-1)%3]]]));
  assert.equal(symmetryAxesTool.safeParse({...t,count:true}).success,false);
}
