/** 自举例子只看交换、结合的对应位置。数字变大或相等仍然成立，偶然同值的别的式子不算例子。 */
import assert from 'node:assert/strict';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
import {operationLawProblem,operationLawTool} from '../src/schema/legacy-math/operation-law-source.ts';
import {lawDisplay} from '../src/ui/stage/legacy-math/law-motion.ts';
import {lawForm,lawMismatches,lawWork} from '../src/schema/legacy-math/operation-law.ts';
import {gradeMathBlank,gradeMathRow} from '../src/runtime/journal/legacy-math/grade.ts';

for(const law of ['加法交换律','乘法交换律','加法结合律','乘法结合律']){
  const t=operationLawTool.parse({kind:'operationLaw',law});
  const {values,first,last,count}=lawWork(t);
  const blanks=values.map((_,i)=>({kind:'digits' as const,label:'第'+i+'项'}));
  const keys=values.map(v=>[String(v)]);
  assert.equal(operationLawProblem(t,blanks,[first+'＝'+last],keys,false),undefined);
  assert.ok(operationLawProblem(t,blanks,[first+'＝'+last],keys.slice().reverse().map((v,i)=>i?v:['100']),false));
  const group=values.map((_,i)=>'格'+i);
  const plan={groups:[group],fields:[values.map((_,i)=>i)],parts:[{tool:t,blanks}]} as MathLessonPlan;
  const good=count===2?['0','432','432','0']:['20','2','5','20','2','5'];
  const row=(v:(string|undefined)[])=>gradeMathRow(plan,group,v,new Map());
  assert.equal(row(good).verdict,'correct');
  assert.equal(row(good.map(()=>'88')).verdict,'correct');
  assert.equal(row(good.map((s,i)=>i?s:undefined)).verdict,'unclear');
  assert.equal(row(good.map((s,i)=>i?s:'3+5')).verdict,'unclear');
  assert.equal(gradeMathBlank(plan,group[1],good[1],'[]'),'unclear');
  const wrong=good.slice();wrong[0]='108';
  assert.deepEqual(row(wrong),{verdict:'retry',corrections:[group[0],group[3]]});
  assert.equal(row(count===2?['1','5','2','4']:['1','2','3','3','1','2']).verdict,'retry');
  assert.deepEqual(lawMismatches(t,good),[]);
}
for(const [law,numbers,demo] of [['乘法分配律',[4,2,25],'(4+2)×25＝4×25+2×25'],['左分配',[25,4,2],'25×(4+2)＝25×4+25×2'],
  ['连减',[234,66,34],'234−66−34＝234−(66+34)'],['连除',[330,5,2],'330÷5÷2＝330÷(5×2)']] as const){
  const t=operationLawTool.parse({kind:'operationLaw',law,numbers});
  assert.equal(operationLawProblem(t,[],[demo],[],false),undefined);
  assert.ok(operationLawProblem(t,[],[demo.replace('＝','≠')],[],false));
}
console.log('自举例、等值错位、按整行复核和分配验算通过');
const reversed=operationLawTool.parse({kind:'operationLaw',law:'乘法结合律',other:true,reverse:true});
assert.equal(lawWork(reversed).first,'8×(6×4)');
assert.equal(lawWork(reversed).last,'(8×6)×4');
const check=operationLawTool.parse({kind:'operationLaw',law:'加法交换律',numbers:[56,89]});
const swapped=(keys:string[])=>operationLawProblem(check,[{kind:'expression',label:'交换后列式'}],
  ['56+89＝89+56'],[keys],false);
assert.equal(swapped(['89+56','89+56=145']),undefined);
for(const wrong of [['56+89'],['89+56','89+56=146'],['90+55'],['145'],[]]) assert.ok(swapped(wrong));
for(const law of ['连减','连除']){
  for(const reverse of [true,undefined]){
    const t=operationLawTool.parse({kind:'operationLaw',law,reverse});
    const {values,first,last}=lawWork(t);
    const blanks=values.map((_,i)=>({kind:'digits' as const,label:'第'+i+'项'}));
    assert.equal(operationLawProblem(t,blanks,[first+'＝'+last],values.map(x=>[String(x)]),false),undefined);
    const check=(a:string,b:string,c:string)=>lawMismatches(t,[a,b,c,a,b,c]);
    assert.deepEqual(check('036','3','4'),[]);
    assert.equal(check('6','3','4')?.length,6);
    if(law==='连减'){
      assert.deepEqual(check('7','3','4'),[]);
      assert.deepEqual(check('2','0','2'),[]);
    }else{
      assert.deepEqual(check('0','3','4'),[]);
      assert.deepEqual(check('8','0','4'),[1,4]);
      assert.deepEqual(check('0','3','00'),[2,5]);
      assert.equal(check('13','3','4')?.length,6);
    }
  }
}

for(const law of ['加法交换律','加法结合律']){
  const tool=operationLawTool.parse({kind:'operationLaw',law,decimal:true});
  const {first,last,count,values}=lawWork(tool);
  const example=[...values.map(String),count===2?'2':'2.6'];
  const blanks=example.map((_,i)=>({kind:'decimalKeys' as const,mode:'等值' as const,label:'第'+i+'项'}));
  assert.equal(operationLawProblem(tool,blanks,[first+'＝'+last,'和是'+example.at(-1)],example.map(s=>[s]),false),undefined);
  const group=example.map((_,i)=>'格'+i);
  const plan={groups:[group],fields:[group.map((_,i)=>i)],parts:[{tool,blanks}]} as MathLessonPlan;
  const row=(v:string[])=>gradeMathRow(plan,group,v,new Map());
  const good=count===2?['0.10','0.2','0.20','0.1','0.3']:['0.1','0.2','3','0.10','0.2','3.000','3.300'];
  assert.equal(row(good).verdict,'correct');
  assert.deepEqual(row([...good.slice(0,-1),'0.30000001']),{verdict:'retry',corrections:group.slice(-1)});
  assert.equal(row(good.map((v,i)=>!i?'1.2':v)).verdict,'retry');
  assert.equal(row(good.map((v,i)=>!i?'1..2':v)).verdict,'retry');
  assert.equal(row(good.map(()=> '0')).verdict,'retry');
}
for(const t of [{decimal:true,law:'乘法交换律'},{law:'加法结合律',numbers:[.2,.4,1]},
  {law:'加法交换律',decimal:true,numbers:[1.2345,2]}])
  assert.ok(!operationLawTool.safeParse({kind:'operationLaw',...t}).success);
console.log('小数运算律自拟两边、末尾零及同步验算通过');

// 同数异位也得分开走。按数字框或符号占的宽度逐帧核对，停下时不重复画原式。
for (const law of Object.keys(lawForm)) for (const reverse of [true, undefined]) {
  const numbers = law.endsWith('交换律') ? [8888, 8888] : law === '连除' ? [9999, 99, 1] : [9999, 3333, 2222];
  const tool = operationLawTool.parse({ kind:'operationLaw', law, numbers, reverse });
  const { first, last } = lawWork(tool);
  const show = (t:number) => lawDisplay(tool, 1, t);
  assert.deepEqual(show(0), lawDisplay(tool, 0, 1));
  assert.deepEqual(show(1), lawDisplay(tool, 2, 0));
  assert.equal(show(0).map(v => v.value).join(''), first);
  assert.equal(show(1).map(v => v.value).join(''), first + last);
  for (let k = 0; k <= 50; k++) {
    const row = show(k / 50);
    for (const [i,a] of row.entries()) for (const b of row.slice(i+1)) {
      const apart = Math.abs(a.x-b.x) >= (a.width*a.scale+b.width*b.scale)/2 - .01;
      assert.ok(apart || Math.abs(a.y-b.y) >= 39*(a.scale+b.scale), law+' '+k+' '+a.value+' '+b.value);
    }
  }
}
console.log('运算律正反向变形不重复画原式，交叉时数字和符号互不遮挡');
