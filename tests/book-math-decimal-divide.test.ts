/** 用竖式每行的余数反向核对乘回的积，再以整数比交叉检验每档近似值。 */
import assert from 'node:assert/strict';
import { divisionWork,divisionLayout,type DecimalDivide } from '../src/schema/legacy-math/decimal-divide.ts';
import { decimalDivideTool, decimalDivideProblem } from '../src/schema/legacy-math/decimal-divide-source.ts';
import type { MathBlank } from '../src/schema/legacy-math/model.ts';

function check(a:string,b:string,props:Partial<DecimalDivide>={}){
  const t=decimalDivideTool.parse({kind:'decimalDivide',mode:'算商',a,b,...props});
  const w=divisionWork(t)!;
  const blanks:MathBlank[]=w.fields.map(({type,label})=>type==='判断'?{kind:'choice',label,choices:w.judgments}:
    {kind:'decimalKeys',mode:type,label});
  const keys=w.fields.map(f=>[f.value]);
  assert.equal(decimalDivideProblem(t,blanks,w.demo,keys),undefined);
  if(blanks.length)assert.ok(decimalDivideProblem(t,blanks,w.demo,keys.map(()=>['0.000001'])));
  assert.ok(decimalDivideProblem(t,blanks,['错行'],keys));
  const divisor=Number(w.right);
  const {pitch,x}=divisionLayout(w);
  for(const [i,r] of w.rows.entries()){
    assert.equal(r.product,divisor*r.digit);
    assert.equal(r.product+r.remainder,r.value);
    assert.ok(r.remainder>=0&&r.remainder<divisor&&r.digit<=9);
    if(i)assert.equal(r.value,10*w.rows[i-1].remainder+Number(r.bring));
    if(r.previous!==undefined){
      assert.ok(r.col>=w.whole.length+w.part.length-1);
      assert.equal(w.rows[r.previous].remainder,r.remainder);
    }
    assert.ok(x(r.col)+pitch/2<480&&x(-w.right.length)>0);
  }
  return w;
}
for(const [a,b,value] of [
  ['22','4','5.5'],['22.4','4','5.6'],['3','4','0.75'],['1.26','18','0.07'],['12.6','0.28','45'],
  ['0.416','32','0.013'],['14.21','7','2.03'],['7.65','0.85','9'],['0.04','0.04','1'],['0','3','0'],
  ['9.00','0.30','30'],['2.07','0.023','90'],['260','0.13','2000'],['80.45','0.0001','804500'],
]){
  const w=check(a,b,{mode:'验算'});
  assert.equal(w.answer,value);
  assert.equal(w.rows.map(r=>r.digit).join(''),value.replace('.',''));
}
assert.equal(check('12.6','0.28',{mode:'移位'}).left,'1260');
assert.equal(check('5.2','0.32',{mode:'转化'}).changed,'520÷32');
assert.equal(check('24','15',{mode:'辨析',printed:'16'}).fields[0].value,'需要改正');
assert.equal(check('3','4').rows[0].digit,0);
assert.equal(check('400','75',{mode:'展开'}).result,'5.333');
assert.equal(check('78.6','11',{mode:'循环'}).answer,'7.14̇5̇');
assert.equal(check('15.3','72',{mode:'取值',precision:2}).rounds[0].text,'0.21');
assert.deepEqual(check('15.3','72',{precision:2}).fields.map(f=>f.value),['0.2125','0.21']);
assert.equal(check('2.29','9',{mode:'循环',precision:2}).answer,'0.254̇');
assert.equal(check('0.117','3').rows.some(r=>r.previous!==undefined),false);
assert.equal(check('26.37','31',{mode:'取值',precision:'一二三位'}).rounds[1].text,'0.85');
for(let a=1;a<49;a++)for(let b=1;b<37;b++){
  const w=check(String(a),String(b),{mode:'取值',precision:'一二三位'});
  for(const r of w.rounds)
    assert.equal(Number(r.text.replace('.','')),Math.floor((2*a*10**r.places+b)/(2*b)));
}
assert.equal(check('15','7',{mode:'循环',precision:2}).answer,'2.1̇42857̇');
for(const [a,b,mode] of [['1','0','算商'],['3','7','算商'],['1','3','取值'],['1','2','循环'],['1','3','转化'],
  ['42','2','辨析'],['001','3','算商'],['1','31','循环'],['2.5','00','取值']])
  assert.ok(!decimalDivideTool.safeParse({kind:'decimalDivide',mode,a,b}).success);
console.log('除数转化、竖式补零、循环节和逐档一次取舍通过');
