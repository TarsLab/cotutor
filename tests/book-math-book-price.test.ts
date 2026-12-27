/** 实际书价可与示例完全不同。校验每列和订正范围，防止误用示例或把百本总价再乘一千。 */
import assert from 'node:assert/strict';
import {gradeMathBlank,gradeMathRow} from '../src/runtime/journal/book-math-lesson-grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
import {examplePrices} from '../src/schema/book-math-book-price.ts';
import {bookPriceProblem,bookPriceTool} from '../src/schema/book-math-book-price-source.ts';

for(const subject of ['语文','数学','科学','英语']){
  const tool=bookPriceTool.parse({kind:'bookPrice',subject});
  const blanks=['单价','十本','百本','千本'].map(label=>({kind:'decimalKeys' as const,label,mode:'等值' as const,suffix:'元'}));
  const group=blanks.map(b=>b.label),plan={parts:[{tool,blanks}],groups:[group],fields:[[0,1,2,3]]} as MathLessonPlan;
  const {keys,demo}=examplePrices(tool);
  assert.equal(bookPriceProblem(tool,blanks,demo,keys.map(v=>[v])),undefined);
  assert.ok(bookPriceProblem(tool,blanks,demo.slice(1),keys.map(v=>[v])));
  assert.equal(gradeMathBlank(plan,group[1],keys[1],JSON.stringify([keys[1]])),'unclear');
  const read=(v:string[])=>gradeMathRow(plan,group,v,new Map());
  assert.equal(read(keys).verdict,'correct');
  assert.equal(read(['3.20','32.00','320','3200']).verdict,'correct');
  assert.equal(read(['0.01','0.1','1','10.0']).verdict,'correct');
  assert.deepEqual(read(['3.21','32.1','32.1','3200']).corrections,['百本','千本']);
  assert.deepEqual(read(['3.201','32.01','320.1','3201']).corrections,['单价']);
  assert.deepEqual(read(['3.2','32','','3200']),{verdict:'unclear',corrections:['百本']});
  for(let i=1;i<2000;i++){
    const v=[(i/100).toFixed(2),(i/10).toFixed(1),String(i),String(i*10)];
    assert.equal(read(v).verdict,'correct');
    v[2]+='0';assert.deepEqual(read(v).corrections,['百本']);
  }
}
console.log('自选单价与总价表通过');
