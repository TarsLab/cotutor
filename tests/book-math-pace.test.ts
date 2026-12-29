/** 同一条时间轴上重放不同路程。核对停止、非整数速度、不同时长与等速。 */
import assert from 'node:assert/strict';
import {paceModel,walkPositions,paceX,type Pace} from '../src/schema/legacy-math/pace.ts';
import {paceProblem,paceTool} from '../src/schema/legacy-math/pace-source.ts';

const pair=(am:number,ad:number,bm:number,bd:number):Pace=>paceTool.parse({kind:'pace',walks:[
  {name:'甲',minutes:am,metres:ad},{name:'乙',minutes:bm,metres:bd}]});
for(const t of [pair(9,675,9,480),pair(6,480,9,480),pair(9,675,6,480),pair(1,72,5,400),pair(3,225,4,300)]) {
  const v=paceModel(t);
  const keys=[...v.compute.map(w=>[String(w.metres/w.minutes)]),[v.winner]];
  assert.equal(paceProblem(t,[...v.compute.map(w=>({kind:'digits' as const,label:w.name,suffix:'米/分'})),
    {kind:'choice',label:'快慢',choices:['甲','乙','一样快']}],v.demo,keys),undefined);
  const p=walkPositions(t,1);
  assert.equal(p[0].x===p[1].x?'一样快':p[0].x>p[1].x?'甲':'乙',v.winner);
  assert.ok(walkPositions(t,v.until).every(w=>w.arrived&&w.x===w.finish));
}
assert.equal(paceModel(pair(9,675,9,480)).winner,'甲');
assert.equal(paceModel(pair(6,480,9,480)).winner,'甲');
assert.equal(paceModel(pair(9,675,6,480)).winner,'乙');
assert.equal(paceModel(pair(1,72,5,400)).compute.length,1);
assert.equal(paceModel(pair(2,120,4,240)).winner,'一样快');
assert.ok(paceProblem(pair(2,123,4,240),[],[],[]));
for(let m=1;m<=20;m++) for(let n=1;n<=20;n++) {
  if(m===1&&n===1) continue;
  const t=pair(m,m*76,n,n*60), max=Math.max(76*m,60*n);
  for(let d=0;d<=20;d++) {
    const [a,b]=walkPositions(t,d);
    assert.equal(a.x,paceX(Math.min(d,m)*76,max));
    assert.equal(b.x,paceX(Math.min(d,n)*60,max));
    assert.equal(a.arrived,d>=m);assert.equal(b.arrived,d>=n);
  }
}
console.log('同一时刻比较、停在终点和按每分钟换算通过');
