/** 遍历每一种首步，核对合并后的算式值。减数和除数不能按原符号直接相减或相除。 */
import assert from 'node:assert/strict';
import {groupWork,regroupDemo} from '../src/schema/legacy-math/regroup.ts';
import {regroupProblem,regroupTool} from '../src/schema/legacy-math/regroup-source.ts';
import {reduceExpression} from '../src/schema/legacy-math/order.ts';
import {gradeMathRow} from '../src/runtime/journal/legacy-math/grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';

const group=['首步','中间值','总值'];
for(const expression of ['528−53−47','169−25−25−50','672−36+64','672+36−64','487−187−139−61','3200÷4÷25',
  '125×13×8','250×13×4','25×4×8','13+46+55+54+87','5+137+45+63+50','2.17+0.59+0.83','14.5−3.24−1.76','0.6+7.91+3.4+0.09','4.02−3.5+0.98','5.17−1.8−3.2']){
  const tool=regroupTool.parse({kind:'regroup',expression}),w=groupWork(expression)!;
  const keys=[...new Set([w.best.line,...w.choices])].map(s=>[s,w.pairs.find(p=>p.line===s)!.value,w.total]);
  const columns=group.map((_,i)=>keys.map(row=>row[i]));
  const kind=w.digits?'expression':'digits';
  const blanks=[{kind:'choice' as const,choices:w.choices,label:'先算'},{kind,label:'小计'},{kind,label:'得数'}] as const;
  assert.equal(regroupProblem(tool,[...blanks],regroupDemo(expression),columns,true),undefined);
  const padBlanks=[blanks[0],...group.slice(1).map(label=>({kind:'decimalKeys' as const,mode:'等值' as const,label}))];
  if(w.digits){
    assert.equal(regroupProblem(tool,padBlanks,regroupDemo(expression),columns,true),undefined);
    assert.ok(regroupProblem(tool,[blanks[0],blanks[1],padBlanks[2]],regroupDemo(expression),columns,true));
  }else assert.ok(regroupProblem(tool,padBlanks,regroupDemo(expression),columns,true));
  const plan={groups:[group],parts:[{tool,blanks:w.digits?padBlanks:blanks,coupled:true}],fields:[[0,1,2]]} as unknown as MathLessonPlan;
  const row=(values:string[])=>gradeMathRow(plan,group,values,new Map(group.map((s,i)=>[s,JSON.stringify(columns[i])]))).verdict;
  for(const v of w.pairs){
    if(w.digits){
      const pad=(s:string)=>s+(s.includes('.')?'00':'.00');
      assert.equal(row([v.line,pad(v.value),pad(w.total)]),'correct');
      assert.equal(row([v.line,pad(v.value)+'00000000000000001',w.total]),'retry');
    }else{
      assert.equal(reduceExpression(v.line)?.result,Number(v.value));
      assert.equal(reduceExpression(v.rest)?.result,Number(w.total));
    }
    assert.equal(row([v.line,v.value,w.total]),'correct');
    assert.equal(row([v.line,'99999',w.total]),'retry');
  }
}
assert.deepEqual(regroupDemo('528−53−47'),['53+47＝100','528−100＝428']);
assert.equal(groupWork('3200÷4÷25')?.best.line,'4×25');
assert.equal(groupWork('672−36+64')?.best.line,'64−36');
assert.equal(groupWork('2.17+0.59+0.83')?.best.value,'3');
for(const s of ['2÷0÷3','2÷3÷4','2+4×5','2−4−5','2+4','3÷4.8÷5','00+2+3'])assert.equal(groupWork(s),undefined);
console.log('任意合法首步、符号随项、连减连除、小数凑整和配套结果通过');
