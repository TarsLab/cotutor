/** 用点在多边形内的独立计算检验每幅图。变换起点、顺逆方向和等面积的多种形状都不影响结果。 */
import assert from 'node:assert/strict';
import type {Point} from '../src/schema/book-lesson-story.ts';
import {latticeCount,latticeInk,latticeOriginal,latticePathMark,latticeMismatch,latticeSample,
  latticeWork,type LatticeSpec} from '../src/schema/book-math-lattice-area.ts';
import {gradeMathRow} from '../src/runtime/journal/book-math-lesson-grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
const mark=(task:LatticeSpec['task'],ps:Point[])=>latticePathMark({task},latticeInk(ps));
assert.deepEqual(latticeCount(latticeOriginal)?.answers,['12','7','14.5']);
for(let k=1;k<=6;k++){
  const t:LatticeSpec={task:'验证',example:k};
  const ps=latticeSample(t),expected=latticeWork(t).keys;
  for(const points of [ps,ps.slice().reverse(),ps.slice(1).concat([ps[0]])]){
    const {inside,edge,value}=latticeCount(points)!;
    assert.equal(inside.length+edge.length/2-1,value);
    assert.equal(mark('验证',points),expected[0]);
    assert.deepEqual(latticeMismatch(expected),[]);
  }
}
for(let x=1;x<=8;x++)for(let y=1;y<=5;y++)for(let p=0;p<=8;p++){
  const count=latticeCount([[0,0],[x,0],[p,y]])!;
  assert.equal(count.value,x*y/2);
  assert.equal(count.inside.length+count.edge.length/2-1,count.value);
}
assert.equal(latticeCount([[0,0],[1,0],[2,0],[2,2],[0,2]])?.edge.length,8);
for(const points of [[[0,0],[4,3],[0,3],[2,0]],[[0,0],[2,2],[1,1],[1,0]],
  [[0,0],[3,0],[3,3],[2,0],[0,3]],[[0,0],[0,4],[0,0]],[[1,2],[2,3],[3,4]]])
  assert.equal(latticeCount(points as Point[]),undefined);
for(const task of ['平分','等高','辅助线','平行四边形','三角形','梯形'] as const){
  const ps=latticeSample({task});
  assert.equal(mark(task,ps),mark(task,ps.slice().reverse()));
}
assert.equal(mark('平分',[[5,3],[8,1]]),'平分面积');
assert.equal(mark('平分',[[0,3],[10,3]]),'平分面积');
assert.notEqual(mark('平分',[[0,3],[10,4]]),'平分面积');
assert.equal(mark('等高',[[10,5]]),'底和高相同');
assert.notEqual(mark('等高',[[4,5]]),'底和高相同');
assert.equal(mark('辅助线',[[6,5],[6,0]]),'分成两块');
assert.notEqual(mark('辅助线',[[6,5],[12,5]]),'分成两块');
assert.equal(mark('三角形',[[5,3],[0,0],[8,0]]),'三角形面积12');
assert.notEqual(mark('梯形',[[0,0],[4,0],[4,3],[0,3]]),'梯形面积12');
assert.equal(mark('平行四边形',[[0,0],[4,0],[4,3],[0,3]]),'平行四边形面积12');
assert.equal(mark('梯形',[[0,0],[4,0],[3,4],[1,4]]),'梯形面积12');
assert.equal(mark('梯形',[[0,0],[2,0],[6,0],[1,4]]),'有三个顶点共线');
assert.equal(mark('验证',[[0,0],[9,0],[3,2]]),undefined);
const group=['图','内部','边界','面积'];
const plan={groups:[group],parts:[{tool:{kind:'latticeArea',task:'验证',example:6},blanks:group.map((label,i)=>i?
  {kind:'decimalKeys',mode:'等值',label}:{kind:'latticePath',task:'验证',example:6,label})}],fields:[[0,1,2,3]]} as MathLessonPlan;
const check=(ps:Point[],...values:string[])=>gradeMathRow(plan,group,[mark('验证',ps),...values],new Map());
const r:Point[]=[[0,0],[2,0],[2,2],[0,2]];
assert.equal(check(r,'1','8','4.0').verdict,'correct');
assert.deepEqual(check(r,'1','4','4').corrections,['边界']);
assert.deepEqual(check(r,'12','7','14.5').corrections,['内部','边界','面积']);
assert.deepEqual(check([[0,0],[3,2],[0,2],[3,0]],'1','8','4').corrections,['图']);
