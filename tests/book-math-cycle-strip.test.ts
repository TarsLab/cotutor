/** 验证首个循环节不包含前缀，同位比较能识别无限小数末尾的差别。 */
import assert from 'node:assert/strict';
import {cycleWork,recurringPart} from '../src/schema/legacy-math/cycle-strip.ts';
import {cycleStripTool,cycleStripProblem} from '../src/schema/legacy-math/cycle-strip-source.ts';
import {cycleText} from '../src/schema/legacy-math/cycle.ts';
for(const [a,prefix,cycle] of [['1.555…','','5'],['1.746746…','','746'],['0.105353…','10','53'],
  ['6.9258258…','9','258'],['1.29090…','2','90']]){
  const t=cycleStripTool.parse({kind:'cycleStrip',a,mode:'简写'});
  const w=cycleWork(t)!;
  assert.deepEqual(recurringPart(a),{whole:a[0],prefix,period:cycle});
  assert.equal(w.expected,cycleText(a[0],prefix,cycle));
  const b={kind:'decimalKeys' as const,mode:'循环' as const,label:'填'};
  assert.equal(cycleStripProblem(t,[b],w.demo,[[w.expected]]),undefined);
  assert.ok(cycleStripProblem(t,[b],w.demo,[[a]]));
}
for(const [a,result] of [['1.29090…','1.291'],['0.018̇3̇','0.018'],['0.444…','0.444'],['7.2̇75̇','7.275']]){
  const t=cycleStripTool.parse({kind:'cycleStrip',a,places:3,mode:'近似'});
  assert.equal(cycleWork(t)?.expected,result);
}
for(const [a,b,result] of [['0.33','0.3̇','＜'],['1.2̇3̇','1.233','＜'],['1.45̇','1.4̇5̇','＞'],['1.2̇3̇','1.2323…','＝']]){
  const t=cycleStripTool.parse({kind:'cycleStrip',a,b,mode:'比较'});
  assert.equal(cycleWork(t)?.expected,result);
  assert.equal(cycleStripProblem(t,[{kind:'choice',choices:['＞','＝','＜'],label:'选'}],cycleWork(t)!.demo,[[result]]),undefined);
}
for(const a of ['1.23…','0.123','1.2̇3','8.9̇','3.121̇2̇'])assert.ok(!cycleStripTool.safeParse({kind:'cycleStrip',mode:'简写',a}).success);
console.log('简写、展开、比较与取舍通过');
