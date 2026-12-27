/** 验证教材的长积、两头极值、重输、修正与空格，防止把试算结果当作孩子提交的数。 */
import assert from 'node:assert/strict';
import { calculateProduct, longDigits, pressProduct } from '../src/schema/book-math-calculator.ts';
import { serialInk } from '../src/schema/book-math-code.ts';
import { mathMark } from '../src/schema/book-math-lesson.ts';
import { mathPart } from '../src/schema/book-math-lesson-source.ts';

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
