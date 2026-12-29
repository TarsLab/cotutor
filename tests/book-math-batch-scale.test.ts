/** 推到 1 亿时再换回原单位核对，防止小数输入或重进把孩子实测值抹成课本例子。 */
import assert from 'node:assert/strict';
import { batchKeys,batchDemo,readSample,sampleMeasure,sampleInk,sampleRecord,type BatchScale } from '../src/schema/legacy-math/batch-scale.ts';
import { batchScaleProblem } from '../src/schema/legacy-math/batch-scale-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
const scale:Record<string,number>={毫米:1,厘米:10,米:1000,千米:1000000,克:1,千克:1000,吨:1000000};
const cases:BatchScale[]=[{kind:'batchScale',material:'纸'},{kind:'batchScale',material:'米'}];
for(const t of cases) {
  const keys=batchKeys(t),blanks=keys.map(()=>({kind:'text' as const,label:'带单位'}));
  assert.equal(batchScaleProblem(t,blanks,batchDemo(t),keys),undefined);
  assert.ok(batchScaleProblem(t,blanks,batchDemo(t),keys.map(a=>a.slice(1))));
  assert.equal(mathDrawing({tool:t,lines:2,prompt:'推算',blanks}).frames.length,8);
  for(let k=1;k<=99999;k+=29)for(let j=0;j<=6;j++){
    const s=String(k/100),val=sampleMeasure(t,s,j)!;
    const [,n,u]=/^(\d+(?:\.\d+)?)(.+?)$/.exec(val)!;
    assert.equal(Math.round(Number(n)*100*scale[u]),k*10**j);
    assert.deepEqual(readSample(sampleInk(s,j)),{s,index:j});
  }
  for(const s of ['-9','00','0.0','3..2','1.','0','.1','9999.01','1.001'])assert.equal(sampleRecord(t,sampleInk(s,3)),undefined,s);
}
assert.equal(sampleMeasure(cases[0],'10',2),'1米');
assert.equal(sampleMeasure(cases[0],'10',6),'10千米');
assert.equal(sampleMeasure(cases[1],'2',6),'2吨');
assert.equal(sampleRecord(cases[0],sampleInk('8',6)),'100张纸约8毫米，推到1亿张纸约8千米');
assert.equal(sampleRecord(cases[1],sampleInk('2.50',6)),'100粒米约2.50克，推到1亿粒米约2.5吨');
assert.equal(readSample([[[1,40]],[[4,50]]]),undefined);
assert.equal(readSample(sampleInk('50',7)),undefined);
assert.deepEqual(readSample(sampleInk('5.',0)),{s:'5.',index:0});
console.log('纸、米实测记录、逐次十倍和单位换算通过');
