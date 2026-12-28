/** 交换、分配、逆向等式、重字母的平方以及只代数值容易漏过的错误。 */
import assert from 'node:assert/strict';
import {readLetter,letterAllowed,letterInk,letterMark,letterMatches,letterValue,type LetterField} from '../src/schema/book-math-letters.ts';
import {gradeMathBlank} from '../src/runtime/journal/book-math-lesson-grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
for(const [left,right] of [
  ['320(a+b)','320a+320b'],['(a+b)²','a²+2ab+b²'],['n(n−3)÷2','n×(n−3)÷2'],
  ['xy','y×x'],['(n+1)×(n+2)÷2','(n²+3n+2)÷2'],['n=m×2+2','2m=n−2'],
  ['b−25=a','a+25=b'],['n−1+n','2n−1'],['2n+2','4+2(n−1)'],['ab÷2','a÷2×b'],
  ['36a÷100+200','200+0.36a'],['n(n+1)÷2','0.5n(n+1)'],['2S÷(a+b)','S÷(0.5b+0.5a)'],
  ['a×0.18','0.180a'],['1.8C+32=F','C=(F−32)÷1.8'],['S=ab','b×a=S'],
]){
  assert.ok(letterMatches('等值',left,right),left);
  assert.ok(letterMatches('等值',right,left),right);
}
for(const [left,right] of [
  ['x²','2x'],['12','1²'],['b−a','a−b'],['a÷a','1'],['1÷(a+1)','1÷a+1'],
  ['n(n−3)÷2','n²−3n÷2'],['a²+b²','(a+b)²'],['x=0','x²=0'],['a=a','b=b'],
  ['n+1','(n+1)+(n−1)(n−2)(n−3)'],['a+2','A+2'],['xy','x+y']
])assert.equal(letterMatches('等值',left,right),false,left);
for(const v of ['1a','a×1','xx','x+x','a8','a(8)','2×x','x²x','x×x','1.00a'])
  assert.equal(letterMatches('简写',v,v),false,v);
for(const v of ['a','2a','ab','ba','8b','x²','0.18m'])assert.ok(letterMatches('简写',v,v));
for(const v of ['','0.','3..4','b5','x()','1++1','x=','x==1','a²²','2÷0','n÷(n−n)','1×÷2',
  '[]','Math.pow(1,2)','1=2=3','a'.repeat(37),'((((((a²)²)²)²)²)²)²'])assert.equal(readLetter(v),undefined,v);
assert.equal(letterValue('1.8C+32',{C:30}),86);
assert.equal(letterValue('1÷a',{a:0}),undefined);
assert.equal(letterValue('3a+5',{x:3}),undefined);
const b:LetterField={kind:'letterKeys',mode:'等值',letters:'abx',label:'拼式子'};
for(const s of ['(x+1)²','b=1.8a','x','a×b','a÷b','3x−1']){
  assert.ok(letterAllowed(b,s));
  assert.equal(letterMark(b,letterInk(b,s)),s);
}
assert.equal(letterAllowed(b,'c'),false);
assert.equal(letterMark(b,letterInk(b,'c')),undefined);
assert.equal(letterMark(b,[[[1,8]]]),undefined);
assert.equal(letterMark(b,[[[.2,11]]]),undefined);
const plan={groups:[['试']],fields:[[0]],parts:[{tool:{kind:'tiles',items:['先','后']},blanks:[b]}]} as MathLessonPlan;
assert.equal(gradeMathBlank(plan,'1.试','x²','["x×x"]'),'correct');
assert.equal(gradeMathBlank(plan,'1.试','x2','["x²"]'),'retry');
assert.equal(gradeMathBlank(plan,'1.试','x+x','["2x"]'),'correct');
assert.equal(letterMatches('原样','x+x','2x'),false);
const numeric:LetterField={kind:'letterKeys',letters:'',mode:'原样',label:'按梯形面积公式列式'};
const formula='(5+7)×2.5÷2×2';
assert.ok(letterAllowed(numeric,formula));
assert.equal(letterMark(numeric,letterInk(numeric,formula)),formula);
assert.ok(!letterAllowed(numeric,'5×a'));
assert.ok(!letterMatches('原样','30',formula));
