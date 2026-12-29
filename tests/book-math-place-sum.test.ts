/** 隔零退位、连续进位、小数点以及分步揭晓。预期值用缩放后的整数独立计算。 */
import assert from 'node:assert/strict';
import { sumRevealed, sumWork, type PlaceSum } from '../src/schema/legacy-math/place-sum.ts';
import { sumProblem, placeSumTool } from '../src/schema/legacy-math/place-sum-source.ts';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';

const subtract:PlaceSum = { kind:'placeSum', a:'503', b:'278', op:'−', paper:'digits' };
const cross = sumWork(subtract);
assert.equal(cross.total,'225');
assert.deepEqual(cross.turns.slice(1,3),[
  {kind:'borrow',col:2,before:5,receive:0},{kind:'borrow',col:1,before:10,receive:3},
]);
const digits:MathBlank[] = ['个','十','百'].map(s => ({ label:s+'位', kind:'digits' }));
assert.equal(sumProblem(subtract,digits,['503−278＝225'],[['5'],['2'],['2']]),undefined);
assert.ok(sumProblem(subtract,digits,['503−278＝225'],[['2'],['2'],['5']]));
const drawing = mathDrawing({tool:subtract,lines:1,blanks:digits,prompt:'算一算。'});
assert.deepEqual(drawing.frames.map(f=>f.action?.gesture),['swipe','drag','drag','tap','tap','tap',undefined]);
assert.deepEqual(sumRevealed(subtract,3,['个','十','百']),[]);
assert.deepEqual(sumRevealed(subtract,4,['个','十','百']),['个']);
const add:PlaceSum = {kind:'placeSum',a:'5.68',b:'1.41',op:'+',paper:'line'};
assert.equal(sumWork(add).total,'7.09');
assert.equal(sumWork({...add,a:'0.1',b:'0.2'}).total,'0.3');
assert.equal(sumWork({...add,a:'6',b:'0.08'}).total,'6.08');
assert.equal(sumWork({...add,a:'99.95',b:'0.05'}).total,'100.00');
assert.equal(sumWork({...subtract,a:'10',b:'9.9'}).total,'0.1');
assert.equal(sumWork({...subtract,a:'0.10',b:'0.1'}).total,'0.00');
assert.deepEqual(sumRevealed(add,2,['总']),[]);
assert.deepEqual(sumRevealed(add,4,['总']),['总']);
const total:MathBlank[] = [{kind:'expression',label:'和'}];
assert.equal(sumProblem(add,total,['5.68+1.41＝7.09'],[['7.09']]),undefined);
assert.ok(sumProblem(add,total,['5.68+1.41＝7.09'],[['7.09','709']]));
assert.ok(sumProblem(add,total,['5.68+1.41＝7.9'],[['7.09']]));
for (const a of ['1.222','-2','12.','01','1.1.3','1000','1e2']) assert.ok(!placeSumTool.safeParse({...add,a}).success);
assert.ok(!placeSumTool.safeParse({...subtract,a:'100'}).success);
for (let a=0; a<=999; a++) for (let b=0; b<=999; b+=17) {
  const left = (a/100).toFixed(2), right = (b/100).toFixed(2);
  assert.equal(sumWork({...add,a:left,b:right}).total, ((a+b)/100).toFixed(2));
  if (a >= b) assert.equal(sumWork({...subtract,a:left,b:right}).total, ((a-b)/100).toFixed(2));
}
console.log('竖式的隔零退位、连续进位和小数点对齐通过');
