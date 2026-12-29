/** 从分出的每份数还原被除数。估算同时检验两条轴的位置和题目准许的答案。 */
import assert from 'node:assert/strict';
import { estimateBounds, unitGroups, type Estimate, type ShareUnits } from '../src/schema/legacy-math/quotient.ts';
import { estimateTool, quotientProblem } from '../src/schema/legacy-math/quotient-source.ts';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';

const share = (a:number,b:number):ShareUnits => ({ kind:'shareUnits', a,b });
const near = (a:number,b:number,step:1|10|100=10):Estimate => ({ kind:'estimateDivision', a,b,step });
const blank:MathBlank = { kind:'digits', label:'每份' };
const setup = (tool: ShareUnits | Estimate) => mathDrawing({ tool, prompt:'试一试', lines: tool.kind==='shareUnits'?1:3, blanks:[blank] });
for (let a=1; a<=9999; a++) for (let b=1; b<=9; b++) {
  const tool = share(a,b), groups = unitGroups(tool);
  if (a%b===0) {
    assert.equal(groups.reduce((n,p)=>n+p.share*b,0),a);
    assert.ok(groups.every(p=>p.amount===p.each*b && p.value===p.amount*10**p.pos));
  } else assert.equal(groups.length,0);
  const { low,high,portion } = estimateBounds(near(a,b));
  assert.ok(low<=a/b && a/b<high);
  assert.ok(Math.abs(low+portion*10-a/b)<1e-10);
}
assert.deepEqual(unitGroups(share(120,3)).map(p=>[p.amount,p.unit,p.each]),[[12,'十',4]]);
assert.deepEqual(unitGroups(share(69,3)).map(p=>[p.amount,p.unit,p.each]),[[6,'十',2],[9,'一',3]]);
assert.deepEqual(setup(share(69,3)).frames.map(f=>f.action?.gesture),['tap','drag','tap','drag','swipe',undefined]);
assert.equal(quotientProblem(share(6400,8),[blank],['6400÷8=800'],[['800']]),undefined);
assert.match(quotientProblem(share(6400,8),[blank],['6400÷8=800'],[['80']])!, /商/);
assert.match(quotientProblem(share(69,2),[],[],[])!,/整除/);
assert.match(quotientProblem(share(48,3),[],[],[])!,/分两次/);
assert.match(quotientProblem(share(222,2),[],[],[])!,/分两次/);
assert.ok(!estimateTool.safeParse(near(440,0)).success);
const t=near(283,3), demo=['270÷3=90','300÷3=100','90＜283÷3＜100'];
assert.equal(quotientProblem(t,[blank],demo,[['90','100']]),undefined);
assert.equal(quotientProblem(t,[blank],demo,[['90']]),undefined);
assert.match(quotientProblem(t,[blank],demo,[['100']])!,/较接近/);
assert.match(quotientProblem(t,[blank],demo,[['90','93']])!,/较接近/);
assert.match(quotientProblem(t,[blank],[...demo.slice(0,2),'90＜283÷3＜99'],[['90']])!,/上下界/);
assert.match(quotientProblem(near(270,3),[],[],[])!,/之间/);
assert.equal(quotientProblem(near(150,2),[blank],['140÷2=70','160÷2=80','70＜150÷2＜80'],[['70','80']]),undefined);
assert.deepEqual(setup(t).frames.map(f=>f.action?.gesture),['tap','tap','swipe',undefined]);
console.log('平均分的计数单位、两部分合并及上下界验算通过');
