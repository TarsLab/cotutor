/** 六次逐位取数，藏起后仍能从记录还原级内和级间的零，读法跟书上示例分开。 */
import assert from 'node:assert/strict';
import { turnDigit, wheelGroups, wheelInk, wheelText } from '../src/schema/legacy-math/number-wheel.ts';
import { placeValueTool, placeValueProblem } from '../src/schema/legacy-math/place-value-source.ts';
import { readLarge } from '../src/schema/legacy-math/place-value.ts';
const task={kind:'placeValue',mode:'读数',n:380715,wheel:true} as const;
const text='三十八万零七百一十五';
assert.ok(placeValueTool.safeParse(task).success);
for(const obj of [{...task,mode:'比较',other:500},{...task,n:0},{...task,mode:'写数',n:undefined,reading:text}])
  assert.ok(!placeValueTool.safeParse(obj).success);
assert.equal(placeValueProblem(task,[{kind:'placeKeys',entry:'读数',label:'示例'}],[text],[[text]]),undefined);
assert.ok(placeValueProblem(task,[],[text],[]));
assert.deepEqual([0,.999999].map(x=>turnDigit(true,x)),[1,9]);
assert.deepEqual([0,.999999].map(x=>turnDigit(false,x)),[0,9]);
for(let i=0;i<10;i++)assert.equal(turnDigit(false,(i+.5)/10),i);
for(const n of ['38','380715','900000','100010','400020001001']){
  const m=wheelText(wheelInk(n),12)!;
  assert.equal(m,n);
  assert.equal(readLarge(Number(m)),readLarge(Number(n)));
}
assert.equal(wheelGroups('380',6).replaceAll(' ',''),'38│0□□□');
for(const bad of [wheelInk('001'),wheelInk('1234567'),[[[1,21],[2,22]]],[[[2,22]]],[[[1,30]]]])
  assert.equal(wheelText(bad as [number,number][][],6),undefined);
console.log('数字转盘、首位非零、按四位分级和转盘原笔通过');
