/** 用不同于示例的价格、距离和乘数交卷。只改一格也要核对所有依赖它的数。 */
import assert from 'node:assert/strict';
import type { MathLessonPlan } from '../src/schema/book-activity.ts';
import { surveySample } from '../src/schema/book-math-survey-product.ts';
import { surveyProductProblem, surveyProductTool } from '../src/schema/book-math-survey-product-source.ts';
import { gradeMathBlank, gradeMathRow } from '../src/runtime/journal/book-math-lesson-grade.ts';

function check(input: object, units: string[]) {
  const t = surveyProductTool.parse({ kind:'surveyProduct', ...input });
  const { values, demo } = surveySample(t);
  const blanks = units.map((suffix,i)=>({kind:'decimalKeys' as const, label:'格'+i, mode:'等值' as const, suffix:suffix||undefined}));
  const keys=values.map(v=>[v]);
  assert.equal(surveyProductProblem(t,blanks,demo,keys),undefined);
  assert.ok(surveyProductProblem(t,blanks,demo.slice(1),keys));
  const group=blanks.map(b=>b.label);
  const plan={parts:[{tool:t,blanks}],groups:[group],fields:[blanks.map((_,i)=>i)]} as MathLessonPlan;
  assert.equal(gradeMathBlank(plan,group[0],values[0],JSON.stringify(keys[0])),'unclear');
  const test=(...numbers:string[])=>gradeMathRow(plan,group,numbers,new Map());
  assert.equal(test(...values).verdict,'correct');
  return test;
}
const fruit=check({mode:'果价',item:'苹果',weight:'0.8'},['元/千克','元']);
assert.equal(fruit('3.80','3.04').verdict,'correct');
assert.equal(fruit('0.01','0.008').verdict,'correct');
assert.deepEqual(fruit('3.80','5.2').corrections,['格1']);
assert.deepEqual(fruit('3.8',''),{verdict:'unclear',corrections:['格1']});
assert.deepEqual(fruit('0.','3.8').corrections,['格0']);
assert.deepEqual(fruit('0','0').corrections,['格0']);
const route=check({mode:'路程'},Array(3).fill('千米'));
assert.equal(route('0.63','2.520','12.60').verdict,'correct');
assert.deepEqual(route('0.63','2.53','12.65').corrections,['格1','格2']);
assert.deepEqual(route('0.63','2.50','12.60').corrections,['格1']);
const pairs=check({mode:'配数',factors:[65,39],places:2},Array(4).fill(''));
assert.equal(pairs('6.5','3.9','65','0.39').verdict,'correct');
assert.equal(pairs('3.9','6.5','0.65','39').verdict,'correct');
assert.deepEqual(pairs('6.5','3.9','6.50','3.90').corrections,['格2','格3']);
assert.deepEqual(pairs('6.5','39','65','0.39').corrections,['格0','格1']);
assert.deepEqual(pairs('6.5','0.39','65','3.9').corrections,['格0','格1','格2','格3']);
for(const data of [{mode:'果价'},{mode:'果价',weight:'0',item:'苹果'},{mode:'配数',places:1},{mode:'路程',item:'苹果',weight:'1'}])
  assert.ok(!surveyProductTool.safeParse({kind:'surveyProduct',...data}).success);
console.log('按实际单价、单程和自选乘数逐组核算通过');
