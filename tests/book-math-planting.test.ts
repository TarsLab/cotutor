/** 分别数点和段，穷举表中五个位置的所有画法。核对两行可互换、只种一端能换边，同时防止局部串行。 */
import assert from 'node:assert/strict';
import {plantInk,plantingWork,treeRowMark,plantPattern,sites,relations} from '../src/schema/legacy-math/planting.ts';
import {plantingTool,plantingProblem} from '../src/schema/legacy-math/planting-source.ts';
import {gradeMathRow} from '../src/runtime/journal/legacy-math/grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
import type {MathBlank} from '../src/schema/legacy-math/model.ts';
import {mathMark} from '../src/schema/legacy-math/model.ts';

const row={kind:'treeRow',label:'示意图',places:5} as const;
for(let mask=1;mask<32;mask++){
  const m=Array.from({length:5},(_,i)=>mask&(1<<i)?'●':'○').join('');
  assert.equal(treeRowMark(row,plantInk(m).reverse()),m);
  assert.equal(mathMark(row,plantInk(m)),m);
}
for(const v of [0,1.3,6])assert.equal(treeRowMark(row,[[[v,0]]]),'');
assert.equal(treeRowMark(row,[[[1,0]],[[1,0]]]),'');
const t={kind:'planting',task:'补表'} as const;
for(const gaps of [3,4] as const)for(const [i,ends] of sites.entries()){
  const s=plantingWork({kind:'planting',task:'试种',gaps,ends});
  assert.equal(s.keys[2][0],String(gaps+1-i));
  assert.equal(s.keys[0][0],plantPattern(gaps,ends));
}
const first=[{kind:'choice',label:'种法',onPage:true,choices:[...sites]},row,
  {kind:'choice',label:'关系',onPage:true,choices:relations},{kind:'digits',label:'棵数'}] satisfies MathBlank[];
const {keys,demo}=plantingWork(t),blanks=[...first,...first],group=blanks.map((_,i)=>'格'+i);
assert.equal(plantingProblem(t,blanks,demo,keys,true),undefined);
assert.ok(plantingProblem(t,blanks,demo,keys,false));
assert.ok(plantingProblem(t,blanks,demo,keys.slice().reverse(),true));
assert.ok(!plantingTool.safeParse({...t,gaps:4}).success);
const plan={parts:[{tool:t,blanks,coupled:true}],groups:[group],fields:[blanks.map((_,i)=>i)]} as unknown as MathLessonPlan;
const table=new Map(group.map((s,i)=>[s,JSON.stringify(keys[i])]));
const grade=(v:string[])=>gradeMathRow(plan,group,v,table).verdict;
for(let i=0;i<4;i++){
  const values=keys.map(k=>k[i]);
  assert.equal(grade(values),'correct');
  values[1]=values[5];
  assert.equal(grade(values),'retry');
}
const ring=plantingWork({kind:'planting',task:'池塘'});
assert.equal(ring.keys[0][0].length,12);
assert.equal(ring.keys[1][0],ring.keys[2][0]);
assert.deepEqual(plantingWork({kind:'planting',task:'路灯'}).keys,[['35'],['700']]);
