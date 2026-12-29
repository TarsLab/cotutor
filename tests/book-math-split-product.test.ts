/** 各种拆法都要按孩子选的两段重算，检查只换切点不换积以及误写一格时给出的订正范围。 */
import assert from 'node:assert/strict';
import {gradeMathBlank,gradeMathRow} from '../src/runtime/journal/legacy-math/grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
import {factorInk,factorCutMark,splitWork} from '../src/schema/legacy-math/split-product.ts';
import {splitProductProblem,splitProductTool} from '../src/schema/legacy-math/split-product-source.ts';
import {reduceExpression} from '../src/schema/legacy-math/order.ts';

for(const [whole,times,reverse] of [[103,12],[55,20,true],[205,24,true],[12,25,true],[999,999]] as const){
  const tool=splitProductTool.parse({kind:'splitProduct',whole,times,reverse});
  const blanks=[{kind:'factorCut' as const,label:'拆数',whole},...['左','右','合计'].map(label=>({kind:'digits' as const,label}))];
  const group=blanks.map(b=>b.label),plan={parts:[{tool,blanks}],groups:[group],fields:[[0,1,2,3]]} as MathLessonPlan;
  const {keys,demo}=splitWork(tool);
  assert.equal(splitProductProblem(tool,blanks,demo,keys.map(v=>[v])),undefined);
  assert.ok(splitProductProblem(tool,blanks,demo,keys.map(()=>['0'])));
  for(const line of demo)for(const s of line.split('＝'))assert.equal(reduceExpression(s)?.result??Number(s),whole*times);
  const read=(args:(string|undefined)[])=>gradeMathRow(plan,group,args,new Map());
  for(let i=1;i<whole;i++){
    const v=[String(i),String(i*times),String((whole-i)*times),String(whole*times)];
    assert.equal(factorCutMark(tool,factorInk(i)),v[0]);
    assert.equal(gradeMathBlank(plan,group[1],v[1],JSON.stringify([keys[1]])),'unclear');
    assert.equal(read(v).verdict,'correct');
    assert.deepEqual(read([v[0],'0',v[2],v[3]]).corrections,['左']);
    assert.deepEqual(read([String(whole-i),...v.slice(1)]).corrections,i===whole-i?undefined:['左','右']);
  }
  assert.equal(read(['0',...keys.slice(1)]).verdict,'retry');
  assert.equal(read(['?',...keys.slice(1)]).verdict,'unclear');
  for(const n of [0,whole,1.1])assert.equal(factorCutMark(tool,factorInk(n)),undefined);
  assert.equal(factorCutMark(tool,[[[2,3]]]),undefined);
}
console.log('按实际两段核对两个部分积和总积通过');
