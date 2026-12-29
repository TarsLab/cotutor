/** 大数举例、互读、改写用合成笔迹覆盖前导空白、内部空位、边界和不整万的选择。 */
import assert from 'node:assert/strict';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
import {gradeMathBlank,gradeMathRow} from '../src/runtime/journal/legacy-math/grade.ts';
import {mathMark} from '../src/schema/legacy-math/model.ts';
import {units} from '../src/schema/legacy-math/place-value.ts';
import {describeNumber,entryInk,numberFromTable,ownNumberMark,readEntry,tableInk,tableKeys,tableSample,workshopDemo} from '../src/schema/legacy-math/number-workshop.ts';
import {numberWorkshopProblem} from '../src/schema/legacy-math/number-workshop-source.ts';
const group=Array.from(units,(_,i)=>'1-格'+i);
const blanks=group.map((_,i)=>({kind:'choice' as const,choices:tableKeys,onPage:true as const,unmarked:'空',label:units[11-i]+'位'}));
const tool={kind:'numberWorkshop' as const,mode:'举数' as const};
const plan={groups:[group],fields:[group.map((_,i)=>i)],parts:[{tool,blanks,prompt:'举例',lines:2}]} as MathLessonPlan;
const keys=Array.from(tableSample,c=>[c.trim()||'空']);
assert.equal(numberWorkshopProblem(tool,blanks,workshopDemo('举数'),keys),undefined);
assert.ok(numberWorkshopProblem(tool,blanks.slice(1),workshopDemo('举数'),keys.slice(1)));
const samples=['100000001','1234567000','60000000000','999999999999','300000000','100000000','99999999','0100000001','110 00000000','0'];
for(const [i,s] of samples.entries()){
  const row=Array.from(s.padStart(12),tableInk);
  assert.equal(numberFromTable(row).trimStart(),s);
  const values=row.map((ink,i)=>mathMark(blanks[i],ink));
  assert.equal(gradeMathBlank(plan,group[3],values[3]!,'[]'),'unclear');
  assert.equal(gradeMathRow(plan,group,values,new Map()).verdict,i<5?'correct':'retry',s);
  assert.equal(gradeMathRow(plan,[...group].reverse(),values,new Map()).verdict,'unclear');
  assert.equal(gradeMathRow(plan,group,[undefined,...values.slice(1)],new Map()).verdict,'unclear');
}
const original='102000300';
const hidden=entryInk({original,other:'10200',stage:1});
assert.ok(!describeNumber('互读',hidden).includes(original));
assert.equal(ownNumberMark('互读',hidden),undefined);
assert.equal(ownNumberMark('互读',entryInk({original,other:original,stage:2})),'两次相同');
assert.equal(ownNumberMark('互读',entryInk({original,other:'10200300',stage:2})),'两次不同');
for(const [i,[original,other,stage]] of ([
  ['2200000000','22',2],['2200000000','220000',1],['230000','23',1],['100000001','',3],
  ['200000000','20',2],['200000000','',3],['220000','022',1],['106000','11',1],
] as const).entries()){
  const record={original,other,stage},ink=entryInk(record);
  assert.deepEqual(readEntry('换单位',ink),record);
  assert.equal(ownNumberMark('换单位',ink)==='改写相符',i<4);
}
assert.equal(readEntry('互读',[[[0,1]],[[2,12]]]),undefined);
assert.equal(readEntry('互读',[[[0,2]]]),undefined);
assert.equal(readEntry('换单位',[[[0,4]]]),undefined);
assert.equal(readEntry('换单位',entryInk({original,other:'1',stage:3})),undefined);
console.log('整行举数、遮数互读、按学生原数改写通过');
