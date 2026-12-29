/** 方向判断允许交换端点、在纸外相交、共用点和重合。独立作答按实画的图核对。 */
import assert from 'node:assert/strict';
import {intersection,pairGrid,pairLabels,pairPlotInk,pairPlotMark,pairType,readPairPlot,strips} from '../src/schema/legacy-math/line-pair.ts';
import {linePairTool,linePairProblem} from '../src/schema/legacy-math/line-pair-source.ts';
const pt=(...xs:number[])=>xs.map(x=>pairGrid[x]);
for(const [points,label] of [
  [pt(0,10,44,45),'互相平行'],[pt(4,7,1,8),'重合'],[pt(0,1,0,22),'相交'],
  [pt(0,20,11,32),'相交'],[pt(2,13,14,3),'互相平行'],[pt(0,54,44,10),'相交']
] as const) {
  const [a,b,c,d]=points;
  for(const ps of [[a,b,c,d],[a,b,d,c],[c,d,a,b],[d,c,b,a]]){
    assert.equal(pairType(ps),label);
    assert.equal(Boolean(intersection(ps)),label==='相交');
    for(const s of pairLabels){
      const ink=pairPlotInk(ps,s);
      assert.equal(pairPlotMark(ink),label===s?'符合所画直线':s);
      assert.deepEqual(readPairPlot(ink),{points:ps,chosen:s});
    }
  }
}
assert.ok(intersection(pt(0,20,11,32))![0]>800);
assert.equal(readPairPlot(pairPlotInk(pt(0,0,2,3))),undefined);
assert.equal(readPairPlot([[[123,24]]]),undefined);
assert.equal(pairPlotMark(pairPlotInk(pt(0,1,2))),undefined);
assert.equal(pairPlotMark(pairPlotInk(pt(1,4,2,15))),undefined);
for(let i=1;i<180;i++) {
  const p=intersection(strips(i))!;
  assert.ok(Math.hypot(p[0]-400,p[1]-170)<.00001);
}
const t=linePairTool.parse({kind:'linePair',mode:'延长',points:[[300,146],[660,86],[300,194],[660,254]]});
const answers=[{kind:'choice' as const,label:'位置',choices:['相交','互相平行']}];
assert.equal(linePairProblem(t,answers,['相交'],[['相交']]),undefined);
assert.ok(linePairProblem(t,answers,['相交'],[['互相平行']]));
assert.equal(linePairTool.safeParse({...t,mode:'自画'}).success,false);
console.log('两条直线的延长、平移、旋转和自画核对通过');
