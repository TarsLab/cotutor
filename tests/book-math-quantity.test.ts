/** 正向允许交换分量或乘数，反向要用总量作被减数或被除数。部分填写可还原，未完成不判断。 */
import assert from 'node:assert/strict';
import {quantityWork,readTerms,termInk,termMark,type Quantity} from '../src/schema/legacy-math/quantity.ts';
import {quantityProblem,quantityTool} from '../src/schema/legacy-math/quantity-source.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';

for (const family of ['购物','分合','行程','加法','减法','乘法','除法'] as const) for(const target of [0,1,2]) {
  const v=[15,3,['分合','加法','减法'].includes(family)?18:45],known:Quantity['known']=[v[0],v[1],v[2]];
  known[target]=null;
  const t:Quantity={kind:'quantity',known,units:family.endsWith('法')?['','','']:family==='购物'?['元/支','支','元']:family==='行程'?['米/分','分','米']:['名','名','名'],family};
  const w=quantityWork(t), label=w.names[target];
  assert.ok(quantityTool.safeParse(t).success);
  assert.equal(w.result,v[target]);
  assert.ok(!w.demo.join('').includes('（）'));
  assert.equal(w.formulas.length,target===2?2:1);
  for(const formula of w.formulas) {
    const tokens=formula.split(/([+−×÷])/);
    assert.equal(termMark(family,termInk(family,tokens)),formula);
    tokens[1]='';
    assert.deepEqual(readTerms(family,termInk(family,tokens)),tokens);
    assert.equal(termMark(family,termInk(family,tokens)),undefined);
  }
  const blanks:MathBlank[]=[{kind:'terms',family,label},{kind:'expression',label:'列式'},{kind:'digits',label,suffix:t.units[target]||undefined}];
  const keys=[w.formulas,w.expressions,[String(w.result)]];
  assert.equal(quantityProblem(t,blanks,w.demo,keys),undefined);
  assert.ok(quantityProblem(t,blanks,w.demo,[['时间÷路程'],...keys.slice(1)]));
  assert.equal(mathDrawing({tool:t,blanks,prompt:'求解',lines:2}).frames.length,5);
  assert.ok(!quantityTool.safeParse({...t,known:v}).success);
}
assert.equal(termMark('行程',[[[1,1]],[[2,1]],[[3,2]],[[1,2]]]),undefined);
assert.equal(termMark('购物',[[[1,3]],[[2,4]],[[3,2]]]),'总价÷数量');
const blank: Quantity = { kind:'quantity',family:'除法',known:[5,null,35],units:['','',''] };
assert.deepEqual(quantityWork(blank).demo,['除数＝被除数÷商','35÷5＝7']);
assert.deepEqual(quantityWork({...blank,family:'减法'}).demo,['减数＝被减数−差','35−5＝30']);
assert.ok(!quantityTool.safeParse({...blank,family:'行程'}).success);
assert.ok(!quantityTool.safeParse({...blank,units:['本','','本']}).success);
console.log('四则各部分和购物、行程、分合关系的顺算、倒推、交换和续填通过');
