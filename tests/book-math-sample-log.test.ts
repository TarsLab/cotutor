/** 零次、反常结果、自记与模拟都按实际次数计数。课堂硬币不要求两面人数相同。 */
import assert from 'node:assert/strict';
import {drawInk,exampleSequence,experiments,readTrials,sampleExample,sampleMismatch,tallyInk,tallyWord,trialMarksMark} from '../src/schema/legacy-math/sample-log.ts';
import {mathMark,type MathBlank} from '../src/schema/legacy-math/model.ts';
for(const mode of experiments){
  const {keys}=sampleExample(mode);
  assert.deepEqual(sampleMismatch({kind:'sampleLog',mode},keys),[]);
  if(mode!=='抛硬币')for(const manual of [false,true]){
    const b:MathBlank={kind:'trialMarks' as const,mode,column:'过程' as const,label:'顺序'};
    assert.equal(mathMark(b,drawInk(exampleSequence(mode),manual)),keys[0]);
    assert.equal(mathMark(b,drawInk([0],manual)),undefined);
    assert.equal(readTrials(mode,drawInk([1,0],manual))?.manual,manual);
  }
}
const mode='摸球',t={kind:'sampleLog' as const,mode} as const;
for(let n=0;n<=25;n++){
  const value='红'.repeat(n)+'蓝'.repeat(25-n);
  const row=[value,tallyWord(n),String(n),tallyWord(25-n),String(25-n)];
  assert.deepEqual(sampleMismatch(t,row),[]);
  assert.deepEqual(sampleMismatch(t,row.map((s,i)=>i===2?'26':s)),[2]);
  assert.deepEqual(sampleMismatch(t,row.map((s,i)=>i===3?tallyWord(n):s)),[3]);
  assert.equal(trialMarksMark({mode,column:'记号'},tallyInk(n)),row[1]);
}
assert.equal(trialMarksMark({mode,column:'记号'},tallyInk(26)),undefined);
for(const ink of [drawInk(Array(26).fill(1)),drawInk([2,0]),drawInk([1.5]),[[[2,1]]] as [number,number][][]])
  assert.equal(readTrials(mode,ink),undefined);
const coin={kind:'sampleLog',mode:'抛硬币'} as const;
assert.deepEqual(sampleMismatch(coin,['28','0','28']),[]);
assert.deepEqual(sampleMismatch(coin,['0','0','0']),[0]);
assert.deepEqual(sampleMismatch(coin,['40','17','24']),[0,1,2]);
