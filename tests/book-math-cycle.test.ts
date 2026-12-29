/** 由余数求出最短循环节，再用点选、回读和老师端逐格判读验证简写。 */
import assert from 'node:assert/strict';
import { cycleParts, cycleText, cycleExpansion, switchCycleDot,cycleDot } from '../src/schema/legacy-math/cycle.ts';
import { divideDecimals } from '../src/schema/legacy-math/decimal-quotient.ts';
import { decimalInk,decimalKeyValue } from '../src/schema/legacy-math/decimal-keys.ts';
import { mathMark } from '../src/schema/legacy-math/model.ts';
import { gradeMathBlank } from '../src/runtime/journal/legacy-math/grade.ts';
import type { MathLessonPlan } from '../src/schema/book-activity.ts';

const cell={kind:'decimalKeys' as const,mode:'循环' as const,label:'商'};
const plan={groups:[['格']],fields:[[0]],parts:[{tool:{kind:'tiles',items:['首','末']},blanks:[cell]}]} as MathLessonPlan;
let count=0;
for(let i=1;i<=55;i++)for(let j=2;j<=60;j++){
  const q=divideDecimals(String(i),String(j),24)!;
  if(q.start===undefined||q.start+q.cycle.length>15)continue;
  const prefix=q.decimals.slice(0,q.start),text=cycleText(q.whole,prefix,q.cycle);
  const bare=q.whole+'.'+prefix+q.cycle;
  let pressed=switchCycleDot(bare,bare.length-1);
  if(q.cycle.length>1)pressed=switchCycleDot(pressed,bare.length-q.cycle.length);
  assert.equal(pressed,text);
  assert.deepEqual(cycleParts(text),{whole:q.whole,prefix,period:q.cycle});
  assert.equal(cycleExpansion(q.whole,prefix,q.cycle,24),q.display.slice(0,-1));
  assert.ok(decimalKeyValue('循环',text));
  assert.equal(mathMark(cell,decimalInk('循环',text)),text);
  assert.equal(gradeMathBlank(plan,'格',text,JSON.stringify([text])),'correct');
  assert.equal(gradeMathBlank(plan,'格',bare,JSON.stringify([text])),'retry');
  count++;
}
assert.ok(count>1000);
for(const text of ['1.3','1.3̇3','2.3̇3̇','1.22̇','1.0̇','0.9̇','1.3̇4̇5̇','1.2̇32̇3','0.1̇21̇2̇','0.1̇212̇','1..5̇','01.1̇'])
  assert.ok(!decimalKeyValue('循环',text),text);
assert.equal(switchCycleDot('1.35',0),'1.35');
assert.equal(switchCycleDot('1.3'+cycleDot+'5',2),'1.35');
assert.equal(switchCycleDot('1.3'+cycleDot+'5',3),'1.3̇5̇');
console.log(count+'组循环小数的简写、选位与判读通过');
