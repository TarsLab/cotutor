/** 相同的数字与符号放进括号前后，减法可能改变方向。用独立的千分位整数验算，避免浮点误差。 */
import assert from 'node:assert/strict';
import {decimalTrace} from '../src/schema/legacy-math/decimal-mix.ts';
import {decimalMixProblem,decimalMixTool} from '../src/schema/legacy-math/decimal-mix-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(const [expression,answers] of [
  ['0.38+0.26+2.6',['0.64','3.24']],['85.7−(15.3−4.8)',['10.5','75.2']],
  ['85.7−15.3−4.8',['70.4','65.6']],['50−(16.45+18.3)',['34.75','15.25']],
  ['1.3+(1.3+1.3+0.1)−0.04',['2.6','2.7','4','3.96']],['1.2+1.2+1.2',['2.4','3.6']],
] as [string,string[]][])for(const final of [true,undefined] as const){
  const t=decimalMixTool.parse({kind:'decimalMix',expression,final});
  const w=decimalTrace(expression)!;
  assert.deepEqual(w.rows.map(v=>v.value),answers);
  const select=!final&&w.choices.length>1;
  const values=final?answers.slice(-1):answers;
  const blanks=[...select?[{kind:'choice' as const,label:'先算',choices:w.choices}]:[],
    ...values.map(()=>({kind:'decimalKeys' as const,mode:'等值' as const,label:'得数'}))];
  const keys=[...select?[[w.rows[0].formula]]:[],...values.map(v=>[v])];
  assert.equal(decimalMixProblem(t,blanks,w.demo,keys),undefined);
  assert.ok(decimalMixProblem(t,blanks,w.demo,keys.map(()=>['0'])));
  assert.equal(mathDrawing({tool:t,prompt:'按顺序算',lines:1,blanks}).frames.length,answers.length*2+1);
}
for(let i=0;i<18000;i++){
  const a=i*713%18000,b=i*893%14589,c=i*607%17000;
  for(const op of ['+','−']){
    const v=op==='+'?b+c:b-c,d=a-v;
    assert.equal(decimalTrace(a/1000+'−('+b/1000+op+c/1000+')')?.result,
      v<0||d<0||!(a%1000||b%1000||c%1000)?undefined:String(d/1000));
  }
}
for(const s of ['(0.1+2)3+4','1.1+(2+3))','1+(2.0)','1.0+2.0+3−4−5','1.1×2+3','1+2+3','−1.1+2+3','01.1+2+3','4.−3+2'])assert.equal(decimalTrace(s),undefined);
console.log('小数加减的括号、符号、逐步验算及题稿核对通过');

import {mixWork} from '../src/schema/legacy-math/decimal-mix.ts';
for(const [expression,route,pivot,after,results] of [
  ['0.25×4.78×4','配对',undefined,'4.78×(0.25×4)',['4.78','1','4.78']],
  ['0.65×202','分配',200,'0.65×200+0.65×2',['130','1.3','131.3']],
  ['2.73×99','分配',100,'2.73×100−2.73×1',['273','2.73','270.27']],
  ['4.75×99+4.75','提取',undefined,'(99+1)×4.75',['100','475']],
  ['56×1.25','拆乘',8,'7×(8×1.25)',['10','70']],
  ['6.1×3.6+3.6×3.9','提取',undefined,'(6.1+3.9)×3.6',['10','36']],
  ['32.5×1.6+3','顺序',undefined,'32.5×1.6+3',['52','55']],
  ['16−0.6×8','顺序',undefined,'16−0.6×8',['4.8','11.2']],
  ['7.2÷(3.4+0.2)','顺序',undefined,'7.2÷(3.4+0.2)',['3.6','2']]
] as const){
  const t=decimalMixTool.parse({kind:'decimalMix',expression,route,pivot});
  const w=mixWork(t)!;
  assert.equal(w.rows[0].line,after);
  assert.deepEqual(w.values,results);
  const blanks=w.values.map(()=>({kind:'decimalKeys' as const,mode:'等值' as const,label:'填数'}));
  assert.equal(decimalMixProblem(t,blanks,w.demo,w.values.map(v=>[v])),undefined);
  assert.ok(decimalMixProblem(t,blanks,w.demo,w.values.map(()=>['9999'])));
}
for(const [expression,route,pivot] of [['1.2×1.4+0.2','提取'],['11.5÷3','顺序'],['1.23×5','配对'],['7.3×9','分配'],['4.8×10','拆乘',7]])
  assert.ok(!decimalMixTool.safeParse({kind:'decimalMix',expression,route,pivot}).success);
console.log('小数简算、配对回填和乘除加减混合计算通过');
