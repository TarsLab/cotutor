/** 验证教材的长积、两头极值、重输、修正与空格，防止把试算结果当作孩子提交的数。 */
import assert from 'node:assert/strict';
import { calculateProduct, longDigits, pressProduct } from '../src/schema/legacy-math/calculator.ts';
import { serialInk } from '../src/schema/legacy-math/code.ts';
import { mathMark } from '../src/schema/legacy-math/model.ts';
import { mathPart } from '../src/schema/book-lesson-material.ts';

const key = (s: string) => [...s].reduce(pressProduct, '');
for (let n = 2; n <= 9; n++) {
  const a = '1'.repeat(n), seq = '123456789'.slice(0, n);
  const expected = seq + [...seq.slice(0,-1)].reverse().join('');
  const expr = a + '×' + a;
  assert.equal(key(expr+'＝'), expr+'＝'+expected);
  assert.equal(calculateProduct(expr), expected);
  const ink = serialInk([...expected]);
  assert.equal(mathMark({ kind: 'longDigits', label: '积' }, ink), expected);
  assert.equal(longDigits(ink.slice(1)), undefined);
}
assert.equal(calculateProduct('999999999×999999999'), '999999998000000001');
assert.equal(calculateProduct('1234567890×12345'), undefined);
assert.equal(key('0000×0＝'), '0000×0＝0');
assert.equal(key('1234567890×9999999999'), '123456789×999999999');
assert.equal(key('××1××＝'), '1×');
assert.equal(key('11×11＝2'), '2');
assert.equal(pressProduct(key('11×11＝'), '退格'), '11×11');
assert.equal(pressProduct('100×', '退格'), '100');
assert.equal(pressProduct('100×0＝0','清空'), '');
assert.equal(longDigits([]), undefined);
assert.equal(longDigits([[[1,10]],[[1,10]]]), undefined);
assert.equal(longDigits(serialInk([...('0'.repeat(19))])), undefined);
assert.equal(longDigits(serialInk([...'001200'])), '001200');
const p = {prompt:'自己试算',calculator:'计算',tool:{kind:'tiles',items:['试算','核对']},lines:1,
  blanks:[{kind:'longDigits',label:'积'}]};
assert.ok(mathPart.safeParse(p).success);
assert.ok(!mathPart.safeParse({...p,calculator:{result:123}}).success);
assert.ok(!mathPart.safeParse({...p,blanks:[{...p.blanks[0],digits:'123'}]}).success);
console.log('乘法计算器、十七位积和长数输入通过');

import { pressDecimal } from '../src/schema/legacy-math/calculator.ts';
import { divideDecimals } from '../src/schema/legacy-math/decimal-quotient.ts';
const press=(s:string,op:'×'|'÷'='×')=>[...s].reduce((v,c)=>pressDecimal(v,c,op),'');
assert.equal(press('.1×.2＝'),'0.1×0.2＝0.02');
assert.equal(press('3.3333×6666.7＝'),'3.3333×6666.7＝22222.11111');
assert.equal(press('3..3×6.7＝'),'3.3×6.7＝22.11');
assert.equal(press('11×0＝.'),'0.');
assert.equal(press('11×.'),'11×0.');
assert.equal(pressDecimal('3.3×6.7＝22.11','退格','×'),'3.3×6.7');
assert.equal(press('3÷0＝','÷'),'3÷0');
assert.equal(press('3÷11＝','÷'),'3÷11＝0.2727272727272727…');
assert.equal(press('3÷.75＝','÷'),'3÷0.75＝4');
assert.equal(divideDecimals('1','7')?.cycle,'142857');
assert.equal(divideDecimals('0.5','0.6')?.start,1);
assert.equal(divideDecimals('134','99',1)?.cycle,'');
assert.equal(divideDecimals('3','1.2')?.display,'2.5');
assert.equal(divideDecimals('99','0.10')?.display,'990');
assert.equal(divideDecimals('0','10')?.display,'0');
assert.equal(divideDecimals('22','0'),undefined);
for(let i=1;i<=99;i++)for(let j=1;j<=120;j++){
  const v=divideDecimals(String(i),String(j))!;
  const raw=BigInt(v.whole+v.decimals),scale=10n**BigInt(v.decimals.length);
  assert.equal(raw,BigInt(i)*scale/BigInt(j));
  if(v.start!==undefined){
    const r0=i%j;
    assert.equal(v.rows[v.start+v.cycle.length-1].remainder,v.start?v.rows[v.start-1].remainder:String(r0));
  }
}
console.log('小数乘除按键、连续余数、循环节和截取位数通过');
