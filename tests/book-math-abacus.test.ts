/** 从各档靠梁的珠子独立计算原图。沿最高位逐档拨数，核对跳过零档后读数不移位。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark, type MathBlank } from '../src/schema/legacy-math/model.ts';
import { placeValueTool, placeValueProblem } from '../src/schema/legacy-math/place-value-source.ts';
import { abacusGroups, loadedRods, placeInk, placeDemo, placeAnswers, rackValue, type PlaceValue } from '../src/schema/legacy-math/place-value.ts';

const examples:[string,string,number][]=[
  ['100','102',602],['100011','034012',534067],['01001110','30210312',35215862],['10010001000','10420020000',60470025000],
];
const blank:MathBlank={kind:'placeKeys',entry:'写数',label:'写数'};
for(const [up,down,n] of examples){
  const beads=Array.from(up.padStart(13,'0'),(c,i):[number,number]=>[+c,+down.padStart(13,'0')[i]]);
  const t:PlaceValue={kind:'placeValue',mode:'算盘',beads};
  assert.ok(placeValueTool.safeParse(t).success);
  assert.equal(rackValue(t),n);
  assert.deepEqual(placeAnswers(t),[String(n)]);
  assert.equal(placeValueProblem(t,[blank],[placeDemo(t)],[[String(n)]]),undefined);
  assert.ok(placeValueProblem(t,[blank],[placeDemo(t)],[[String(n+1)]]));
  assert.equal(mathDrawing({tool:t,prompt:'算盘',lines:1,blanks:[blank]}).frames.length,abacusGroups(n).length+3);
  for(const bad of [{...t,n},{...t,beads:beads.slice(1)},{...t,beads:[[1,2],...beads.slice(1)]},
    {...t,beads:[...beads.slice(1),[1,5]]},{...t,mode:'读数'}])assert.ok(!placeValueTool.safeParse(bad).success);
}
for(const n of [440000,4853000,6009500,80000040,25307000]){
  const t:PlaceValue={kind:'placeValue',mode:'拨数',n},b:MathBlank={...blank,entry:'数数' as const};
  assert.ok(placeValueTool.safeParse(t).success);
  assert.equal(placeValueProblem(t,[b],[String(n)],[[String(n)]]),undefined);
  assert.equal(mathMark(b,placeInk(String(n),b.entry)),String(n));
  assert.equal(loadedRods(n).length,String(n).replaceAll('0','').length);
  assert.equal(mathDrawing({tool:t,prompt:'拨数',lines:1,blanks:[b]}).frames.length,loadedRods(n).length+2);
}
console.log('算盘两上五下、靠梁计数、空档和计数器按数位拨数通过');
