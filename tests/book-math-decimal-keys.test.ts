/** 从原笔回读小数与读法。保留一位小数时的 1.0、化简时的 1、表示同一长度时的 1.00 需分开核对。 */
import assert from 'node:assert/strict';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
import {decimalInk,decimalKeysMark,decimalCanonical,decimalKeyValue} from '../src/schema/book-math-decimal-keys.ts';
import {mathMark} from '../src/schema/book-math-lesson.ts';
import {gradeMathBlank} from '../src/runtime/journal/book-math-lesson-grade.ts';

for(const mode of ['原样','等值','读法'] as const){
  const cell={kind:'decimalKeys' as const,mode,label:'数'};
  const plan={groups:[['格']],fields:[[0]],parts:[{tool:{kind:'tiles',items:['读','写']},blanks:[cell]}]} as MathLessonPlan;
  const check=(v:string,key:string)=>gradeMathBlank(plan,'格',mathMark(cell,decimalInk(mode,v))??'?',JSON.stringify([key]));
  const vals=mode==='读法'?['零点零零九','一百零五点零四零','八千八百四十八点八六']:['1.0','0.0001','30.050','0','2099.00'];
  for(const v of vals){
    assert.ok(decimalKeyValue(mode,v));assert.equal(check(v,v),'correct');
    assert.equal(decimalKeysMark(mode,decimalInk(mode,v)),v);
    assert.equal(check(v.slice(0,-1),v),v.length===1?'unclear':mode==='等值'&&v.endsWith('0')&&!v.endsWith('.0')?'correct':'retry');
  }
  if(mode!=='读法'){
    assert.equal(check('1','1.0'),mode==='等值'?'correct':'retry');
    assert.equal(check('1.00','1.0'),mode==='等值'?'correct':'retry');
    for(const s of ['1.','01','1.000000000000000000001','1.0.0'])assert.equal(check(s,'1'),'retry');
    assert.equal(check('.5','0.5'),'retry');
  }
  assert.equal(decimalKeysMark(mode,[]),undefined);
  for(const bad of [[[[1,0]]],[[[0,8]]],[[[2.1,9]]],[[[1,8],[1,8]]]])assert.equal(decimalKeysMark(mode,bad as [number,number][][]),undefined);
}
assert.equal(decimalCanonical('0.01000'),'0.01');
console.log('本地小数键盘、原样写数、等值和读法通过');
