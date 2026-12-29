/** 从万到亿的空级读零、带零回填、三次换档与独立数位表。用合成数据覆盖每个数位和临界值。 */
import assert from 'node:assert/strict';
import { localMathBlank, mathDrawing, mathMark, type MathBlank } from '../src/schema/legacy-math/model.ts';
import { placeValueTool, placeValueProblem } from '../src/schema/legacy-math/place-value-source.ts';
import { countTo, leadingDifference, maxPlace, parseLarge, placeAnswers, placeDemo, placeEntry, placeInk, placeValueRevealed,
  putPlace, readLarge, roundedValue, type PlaceValue } from '../src/schema/legacy-math/place-value.ts';

const spoken:MathBlank={kind:'placeKeys',entry:'读数',label:'读作'};
const written:MathBlank={kind:'placeKeys',entry:'写数',label:'写作'};
for(const [n,s] of [
  [0,'零'],[10,'十'],[110,'一百一十'],[1010,'一千零一十'],[10100,'一万零一百'],
  [100000,'十万'],[10030040,'一千零三万零四十'],[100000000,'一亿'],
  [100001000,'一亿零一千'],[10040002000,'一百亿四千万二千'],[400305000000,'四千零三亿零五百万'],
  [700300200000,'七千零三亿零二十万'],[300700400,'三亿零七十万零四百'],[500407001306,'五千零四亿零七百万一千三百零六']
] as const) {
  assert.equal(readLarge(n),s);
  assert.equal(parseLarge(s),n);
  assert.equal(mathMark(spoken,placeInk(s,'读数')),s);
  assert.equal(mathMark(written,placeInk(String(n),'写数')),String(n));
}
let checked=0;
for(const high of [0,1,10,100,101,1000,1001,9999]) for(let i=0;i<10000;i++){
  const n=high*1e8+i*1e4+((i*731)%10000);
  assert.equal(parseLarge(readLarge(n)),n);
  checked++;
}
for(const s of ['','一十','十十','零零','三十亿万','一百亿一','万万','一亿零零九','100'])assert.equal(parseLarge(s),undefined);
assert.throws(()=>readLarge(maxPlace+1));
assert.ok(localMathBlank(spoken));
assert.equal(putPlace('',4,'3'),'3□□□□');
const partial=placeInk('3□□01','写数');
assert.equal(placeEntry(written,partial),'3□□01');
assert.equal(mathMark(written,partial),undefined);
assert.equal(putPlace('30001',2,'5'),'30501');
assert.equal(mathMark(written,[[[2,81]]]),undefined);
assert.equal(mathMark(spoken,[[[1,60.5]]]),undefined);
assert.equal(mathMark(written,placeInk('0003','写数')),'0003');
const dial:PlaceValue={kind:'placeValue',mode:'数数',n:99990000,place:4,count:1};
assert.equal(countTo(dial),100000000);
assert.equal(leadingDifference(dial.n!,countTo(dial)),8);
assert.equal(countTo({...dial,down:true,n:100000000}),99990000);
assert.equal(roundedValue(99994999,4),9999);
assert.equal(roundedValue(99995000,4),10000);
assert.deepEqual(placeAnswers({...dial,mode:'数位',place:9,count:3}),['十亿位','百亿位','千亿位']);
assert.equal(placeDemo({kind:'placeValue',mode:'改写',n:300000000,place:4}),'300000000＝30000万');
const header:PlaceValue={kind:'placeValue',mode:'数位',place:9,count:3};
assert.deepEqual(placeValueRevealed(header,1,['甲','乙','丙']),[]);
assert.deepEqual(placeValueRevealed(header,2,['甲','乙','丙']),['甲']);
assert.deepEqual(placeValueRevealed(header,3,['甲','乙','丙']),['甲','乙']);
const t:PlaceValue={kind:'placeValue',mode:'写数',reading:'一亿零一'};
assert.ok(placeValueTool.safeParse(t).success);
for(const bad of [{...t,n:100000001},{...dial,n:123},{...dial,n:0,down:true},{...dial,n:1e11,place:11,count:9},
  {kind:'placeValue',mode:'单位',place:7,count:2},{kind:'placeValue',mode:'改写',place:4,n:30001}])
  assert.ok(!placeValueTool.safeParse(bad).success);
assert.equal(placeValueProblem(t,[written],['100000001'],[['100000001']]),undefined);
assert.match(placeValueProblem(t,[written],['100000001'],[['10001']])!,/重.*计算/);
assert.match(placeValueProblem(t,[spoken],['100000001'],[['100000001']])!,/键盘/);
assert.equal(mathDrawing({tool:t,prompt:'写数',blanks:[written],lines:1}).frames.length,5);
console.log(checked+' 组分级读数、连续进位、换级、空档与近似数核对通过');

// 首句是听数题唯一的出题依据。未进跟学时不下发读法、数码或带数码的示范图。
const listen:PlaceValue={kind:'placeValue',mode:'写数',listen:2};
assert.ok(placeValueTool.safeParse(listen).success);
for(const t of [{...listen,n:20340},{...listen,reading:'二万零三百四十'},{...listen,mode:'读数'},{...listen,listen:4}])
  assert.ok(!placeValueTool.safeParse(t).success);
assert.deepEqual(placeAnswers(listen),[]);
assert.equal(placeValueProblem(listen,[written],['20340'],[['20340']],'二万零三百四十。'),undefined);
for(const opening of ['','十。','二万三百四十','二万零三百四十一','跟我读二万零三百四十'])
  assert.ok(placeValueProblem(listen,[written],['20340'],[['20340']],opening));
const task=mathDrawing({tool:listen,lines:1,blanks:[written],prompt:'听一听'});
assert.equal(task.frames.length,4);
assert.deepEqual(task.picture,{kind:'mathLesson',tool:listen});
assert.deepEqual(task.pictureFor!([{speech:'二万零三百四十。'}]),
  {kind:'mathLesson',tool:{kind:'placeValue',mode:'写数',reading:'二万零三百四十'}});
