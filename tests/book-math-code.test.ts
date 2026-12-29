/** 号码不是整数。分段补零、改中间一位、不同书写顺序都应按最后留下的位次核对。 */
import assert from 'node:assert/strict';
import { codeBands, serialDigits, serialInk, type CodeTool } from '../src/schema/legacy-math/code.ts';
import { codeProblem } from '../src/schema/legacy-math/code-source.ts';
import { mathDrawing, localMathBlank, mathMark, type MathBlank } from '../src/schema/legacy-math/model.ts';

const example:CodeTool = {kind:'code', bands:[
  {name:'班级',places:2,value:3}, {name:'顺序',places:2,value:7},
]};
const serial:MathBlank = {kind:'serial',label:'学号',places:4};
const row = ['03 07'];
assert.ok(localMathBlank(serial));
assert.equal(codeProblem(example,[serial],row,[['0307']]),undefined);
assert.ok(codeProblem(example,[serial],row,[['307']]));
assert.ok(codeProblem(example,[serial],['03 7'],[['0307']]));
assert.ok(codeProblem(example,[{...serial,places:3}],row,[['0307']]));
const tooWide = structuredClone(example);
tooWide.bands[0].value=100;
assert.ok(codeProblem(tooWide,[serial],row,[['0307']]));
for (let i=0;i<10000;i++) {
  const number=String(i).padStart(4,'0');
  assert.equal(mathMark(serial,serialInk([...number]).reverse()),number);
}
const partial = serialInk(['0','','0','7']);
assert.deepEqual(serialDigits(4,partial),['0','','0','7']);
assert.equal(mathMark(serial,partial),undefined);
assert.equal(mathMark(serial,[...partial,[[2,13]]]),'0307');
for (const [x,y] of [[0,13],[1,13],[2,9],[2.1,10],[2,13.5],[5,12],[2,20]]) {
  assert.equal(serialDigits(4,[...partial,[[x,y]]]),undefined);
}
assert.equal(serialDigits(4,[...partial,[[2,10],[2,11]]]),undefined);

const mask:CodeTool = {kind:'code',bands:[6,8,3,1].map(places=>({name:'第'+places+'段',places}))};
const demo = ['6位 8位 3位 1位'];
assert.equal(codeProblem(mask,[],demo,[]),undefined);
assert.ok(codeProblem(mask,[serial],demo,[['0000']]));
assert.ok(codeProblem({...mask,bands:[...mask.bands,{name:'多',places:1}]},[],demo,[]));
const bands=codeBands(mask);
assert.deepEqual(bands.map(b=>[b.start+1,b.end]),[[1,6],[7,14],[15,17],[18,18]]);
assert.ok(bands.every(b=>b.text===undefined&&b.x(0)>0&&b.x(b.places-1)<800));
const frames=mathDrawing({prompt:'看分段',lines:1,tool:mask,blanks:[]}).frames;
assert.deepEqual(frames.map(f=>f.action?.gesture),['swipe','swipe','swipe','tap',undefined]);
console.log('编学号补零、保留位次和只看分段通过');
