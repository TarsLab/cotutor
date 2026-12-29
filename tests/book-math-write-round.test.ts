/** 从中文读法写回阿拉伯数字，再从该数取近似数。自选的大数只查位数与首位。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark, type MathBlank } from '../src/schema/legacy-math/model.ts';
import { placeValueProblem, placeValueTool } from '../src/schema/legacy-math/place-value-source.ts';
import { placeDemo, placeEntry, placeInk, placeAnswers, readLarge, type PlaceValue } from '../src/schema/legacy-math/place-value.ts';

for (const [n,round,v] of [[1862690,4,186],[1683336,4,168],[10909,4,1],[706498900,8,7],[5615000000,8,56],
  [724000000,8,7],[4005900,4,401],[384080000,8,4],[100333900000,8,1003],[9950000000,8,100]] as const) {
  const t:PlaceValue={kind:'placeValue',mode:'写数',reading:readLarge(n),round};
  const b:MathBlank[]=[{kind:'placeKeys',label:'原数',entry:'写数'},{kind:'digits',label:'约是',suffix:round===4?'万':'亿'}];
  assert.ok(placeValueTool.safeParse(t).success);
  assert.deepEqual(placeAnswers(t),[String(n),String(v)]);
  assert.equal(placeValueProblem(t,b,[placeDemo(t)],[[String(n)],[String(v)]]),undefined);
  assert.ok(placeValueProblem(t,b,[placeDemo(t)],[[String(n)],[String(v+1)]]));
  assert.ok(placeValueProblem(t,b.slice(0,1),[placeDemo(t)],[[String(n)]]));
  assert.ok(!placeValueTool.safeParse({...t,n}).success);
  assert.ok(!placeValueTool.safeParse({...t,reading:'九'}).success);
  assert.equal(mathDrawing({tool:t,prompt:t.reading!,lines:1,blanks:b}).frames.length,Math.ceil(String(n).length/4)+4);
}
const b:MathBlank={kind:'placeKeys',label:'自己写',entry:'自选'};
for(let k=1;k<=12;k++){
  const t:PlaceValue={kind:'placeValue',mode:'自选',count:k};
  assert.ok(placeValueTool.safeParse(t).success);
  assert.ok(!placeValueTool.safeParse({...t,n:1}).success);
  assert.equal(placeValueProblem(t,[b],[placeDemo(t)],[[k+'位']]),undefined);
  for(const n of [10**(k-1),10**k-1]) {
    const ink=placeInk(String(n),'自选');
    assert.equal(placeEntry(b,ink),String(n));
    assert.equal(mathMark(b,ink),k+'位');
    assert.equal(mathMark(b,placeInk(String(n).slice(0,-1)+'□','自选')),undefined);
    assert.notEqual(mathMark(b,placeInk('0'+n,'自选')),(k+1)+'位');
  }
}
console.log('读法写数再取近似数、自选不同位数与原笔回看通过');
