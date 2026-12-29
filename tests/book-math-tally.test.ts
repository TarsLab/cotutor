/** 逐笔核正字、钩与圈。同一项的姓名和票数必须配对，不能单独对调一行。 */
import assert from 'node:assert/strict';
import { tallyLines,tallyStrokes,type Tally } from '../src/schema/legacy-math/tally.ts';
import { tallyProblem,tallyTool,tallyValue } from '../src/schema/legacy-math/tally-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
const num={kind:'digits' as const,label:'人数'};
const name={kind:'choice' as const,label:'姓名',choices:['甲','乙']};
const rows=[{name:'甲',marks:'正正正'},{name:'乙',marks:'正正正正2'}];
const votes:Tally={kind:'tally',ask:'姓名和票数',rows};
const form=[name,name,num,num],keys=[['甲','乙'],['乙','甲'],['15','22'],['22','15']];
assert.equal(tallyProblem(votes,form,keys,true),undefined);
assert.ok(tallyProblem(votes,form,keys));
assert.ok(tallyProblem(votes,form,[keys[0],keys[1],keys[3],keys[2]],true));
assert.ok(tallyProblem({...votes,ask:'最多',rows:[rows[0],{...rows[1],marks:rows[0].marks}]},[name],[['甲']]));
const stroke:Tally={kind:'tally',ask:'笔画',rows:[{name:'正',marks:'正'}]};
assert.equal(tallyProblem(stroke,[num,num],[['5'],['5']]),undefined);
assert.equal(tallyStrokes.length,5);
assert.equal(mathDrawing({tool:stroke,prompt:'试一试',lines:1,blanks:[]}).frames.length,6);
for(let n=1;n<=60;n++){
  const marks='正'.repeat(Math.floor(n/5))+(n%5||'');
  assert.equal(tallyValue(marks),n);
  const t={...votes,rows:[rows[0],{name:'乙',marks}]};
  assert.ok(tallyTool.safeParse(t).success);
  assert.ok(tallyLines(t)[1].symbols.every(({x})=>x>205&&x<740));
}
const table:Tally={kind:'tally',ask:'计数',rows:['正1','√'.repeat(8),'正正正正正正3','○'.repeat(12)].map((marks,i)=>({name:String(i),marks}))};
assert.equal(tallyProblem(table,[num,num,num,num],[['6'],['8'],['33'],['12']]),undefined);
assert.equal(tallyProblem({...table,ask:'最多最少'},[name,name],[['2'],['0']]),undefined);
assert.equal(tallyProblem({...votes,ask:'相差'},[num],[['7']]),undefined);
assert.equal(tallyProblem({...votes,ask:'合计'},[num],[['37']]),undefined);
assert.ok(tallyProblem({...votes,ask:'合计'},[num],[['7']]));
for(const marks of ['','15','正5','3正','正○','√○','正'.repeat(13)])
  assert.ok(!tallyTool.safeParse({...votes,rows:[rows[0],{name:'乙',marks}]}).success);
console.log('记录单逐笔读数和两列关联通过');
