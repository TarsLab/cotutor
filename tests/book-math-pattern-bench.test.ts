/** 拼方检查两片投影及面积，创作检查实际摆放。整体挪动或更换摆放次序不能影响作品。 */
import assert from 'node:assert/strict';
import {patternSample,patternSets,patternGoal,patternWork,patternTilesMark,patternRead,tileInk,piecePath,
  describePattern,type Stamp,type PatternBench} from '../src/schema/legacy-math/pattern-bench.ts';
import {patternBenchTool,patternBenchProblem} from '../src/schema/legacy-math/pattern-bench-source.ts';
for(const kit of patternSets)for(const another of [undefined,true] as const){
  const t:PatternBench={kind:'patternBench',kit,another};
  if(another&&(kit==='七巧板'||kit==='花边')){assert.equal(patternBenchTool.safeParse(t).success,false);continue;}
  const {demo,stamps}=patternWork(t),b={kind:'patternTiles' as const,label:'设计',kit,another};
  const key=patternGoal(t);
  assert.equal(patternTilesMark(b,tileInk(stamps)),key,kit);
  assert.equal(patternBenchProblem(t,[b],demo,[[key]]),undefined);
  assert.ok(patternBenchProblem(t,[b],demo,[['随便']]));
  assert.equal(patternTilesMark(b,tileInk(stamps.slice(0,1))),undefined);
  assert.equal(patternTilesMark(b,tileInk(stamps.slice().reverse())),key);
  assert.match(describePattern(t,tileInk(stamps)),/外框/);
  assert.equal(patternRead(kit,tileInk([[0,0,10,8]])),undefined);
  if(kit!=='花边'){
    assert.equal(patternRead(kit,tileInk([[0,4,1,1]])),undefined);
    assert.equal(patternRead(kit,tileInk([[0,0,1,1],[0,1,2,1]])),undefined);
    const moved=stamps.map(([i,r,x,y]):Stamp=>[i,r,x+1,y-1]);
    assert.equal(patternTilesMark(t,tileInk(moved)),key);
  }
  if(stamps.length===2){
    assert.equal(patternTilesMark(t,tileInk([[0,0,1,2],[1,0,6,2]])),'尚未接边');
    const area=stamps.map(s=>piecePath(kit,s)).map(p=>Math.abs(p.reduce((a,[x,y],i)=>{
      const [u,v]=p[(i+1)%p.length];return a+x*v-y*u;
    },0))/2);
    assert.deepEqual(area,[4.5,4.5]);
  }
}
const set={kit:'七巧板' as const},parts=patternSample(set);
parts[1]=[6,0,4,3];
assert.equal(patternTilesMark(set,tileInk(parts)),'有重叠');
assert.equal(patternTilesMark({kit:'花边'},tileInk([[1,0,0,0],[1,0,0,0]])),'图案完全叠合');
