/** 逐格路线按课本各格坐标复核，允许任意先后顺序和中间退回，禁止跳格、跨边界和斜跳。 */
import assert from 'node:assert/strict';
import {shiftBoardProblem} from '../src/schema/legacy-math/shift-board-source.ts';
import {shiftItems,shiftWork,shiftSample,shiftPathMark,describeShift,readShift} from '../src/schema/legacy-math/shift-board.ts';
const results=['上5','右7','左6','下5','右4','右9下4','左10下7','左8上9'];
for(const [i,item] of shiftItems.entries()){
  const t={kind:'shiftBoard' as const,item};
  const {keys,demo,start,goal,steps,food}=shiftWork(t);
  assert.equal(steps.map(s=>s.dir+s.count).join(''),results[i]);
  const field={kind:'shiftPath' as const,item,label:'平移'};
  const labels=keys.length===1?[field]:[field,{kind:'choice' as const,label:'方向',choices:['上','下','左','右']},{kind:'digits' as const,label:'距离'}];
  assert.equal(shiftBoardProblem(t,labels,demo,keys.map(k=>[k])),undefined);
  assert.ok(shiftBoardProblem(t,labels,['随便填'],keys.map(k=>[k])));
  for(const via of [true,false]){
    const ink=shiftSample(t,via);
    assert.equal(shiftPathMark(t,ink),keys[0]);
    assert.notEqual(shiftPathMark(t,[ink[0].slice(0,-1)]),keys[0]);
    assert.equal(shiftPathMark(t,[[ink[0][0],start,...ink[0]]]),keys[0]);
    if(via&&food)assert.ok(describeShift(t,ink).startsWith('向'+steps[1].dir));
  }
  assert.equal(readShift(t,[[goal]]),undefined);
  assert.equal(readShift(t,[[[start[0]-1,start[1]+1]]]),undefined);
  assert.equal(readShift(t,[[[-1,2]]]),undefined);
}
