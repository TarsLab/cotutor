/** 用样线和图尺从正反两个方向截取长度，逐笔核对开度与方向，不能只看总长。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark } from '../src/schema/legacy-math/model.ts';
import { between } from '../src/schema/legacy-math/straight.ts';
import { compassProblem } from '../src/schema/legacy-math/compass-source.ts';
import {
  compassDemo, measurePath, readStrides, swing, transferKey, transferDemo, transferLimit, transferStart, strideInk,
  type Compass, type Span, type Transfer, type Strides,
} from '../src/schema/legacy-math/compass.ts';

const sample:Compass={kind:'compass',path:[[180,85],[540,235]],other:[[204,245],[564,95]]};
const paths:Compass[]=[sample,{...sample,path:[[215,225],[575,225]],other:[[395,53],[395,296]]},
  {...sample,path:[[196,91],[312,65],[396,176],[612,156]],other:[[163,249],[671,249]]}];
for(const [i,t] of paths.entries()){
  const {marks,length,relation}=measurePath(t);
  assert.equal(relation,['＝','＞','＜'][i]);
  if(i!==1){
    // 竖线的特大开度另作视窗越界检查。
    assert.equal(compassProblem(t,[],[compassDemo(t)],[]),undefined);
  } else assert.ok(compassProblem(t,[],[compassDemo(t)],[]));
  assert.ok(compassProblem(t,[],['两段一定等长'],[]));
  assert.ok(Math.abs(between(marks[0],marks.at(-1)!)-length)<1e-7);
  const g=mathDrawing({tool:t,prompt:'比较',lines:1,blanks:[]});
  assert.equal(g.frames.length,t.path.length*2+1);
  for(let j=1;j<t.path.length;j++){
    const p:Span=[t.path[j-1],t.path[j]],q:Span=[marks[j-1],marks[j]];
    for(let f=0;f<=100;f++){
      const pair=swing(p,q,f/100);
      assert.ok(Math.abs(between(...pair)-between(...p))<1e-7);
      if(f===100) assert.ok(between(pair[1],q[1])<1e-7);
    }
  }
}
const choice={kind:'choice' as const,choices:['＜','＞','＝'],label:'比较'};
assert.ok(compassProblem(sample,[choice],[compassDemo(sample)],[['＜']]));
assert.equal(compassProblem(sample,[choice],[compassDemo(sample)],[['＝']]),undefined);
let n=0;
for(const source of ['线段','图尺'] as const) for(const count of [2,3] as const) for(let length=6;length<=36;length++){
  const t:Transfer={kind:'transfer',source,count,length};
  const limit=transferLimit(t);
  const blank:Strides={kind:'strides',limit,count,label:'照样线画'};
  const key=transferKey(t);
  const err=compassProblem(t,[blank],[transferDemo(t)],[[key]]);
  if (t.length*count>limit || (source==='图尺' && count===3)){assert.ok(err);continue;}
  assert.equal(err,undefined);
  const parts=transferStart(t);
  parts.targets.slice(1).forEach((p,i)=>assert.ok(Math.abs(between(parts.targets[i],p)-between(...parts.given))<1e-7));
  for(let first=0;first<=limit-count*length;first++){
    const a=Array.from({length:count+1},(_,j)=>first+j*length);
    for(const seq of [a,[...a].reverse()]){
      assert.equal(mathMark(blank,strideInk(seq)),key);
      assert.deepEqual(readStrides(blank,strideInk(seq)),seq);
      assert.equal(mathMark(blank,strideInk(seq.slice(0,-1))),undefined);
      assert.notEqual(mathMark(blank,strideInk(seq.map((v,i)=>v+Number(i===1)))),key);
      assert.notEqual(mathMark(blank,strideInk(seq.map((v,i)=>i===2?seq[0]:v))),key);
      n++;
    }
  }
  assert.equal(mathMark(blank,[[[0,3],[30,3]]]),undefined);
  assert.equal(mathMark(blank,strideInk([-1,1,2])),undefined);
}
console.log(n+' 组连续移取、开度、反方向、折返和中间落点校验通过');
