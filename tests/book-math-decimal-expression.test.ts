/** 按独立例值核对小数等式、分配律、零和凑整次序。中途不近似，避免把无限小数当作精确值。 */
import assert from 'node:assert/strict';
import { decimalSteps, exactStep } from '../src/schema/legacy-math/decimal-expression.ts';
import { operationLawProblem, operationLawTool } from '../src/schema/legacy-math/operation-law-source.ts';
import { lawWork } from '../src/schema/legacy-math/operation-law.ts';
import { groupWork } from '../src/schema/legacy-math/regroup.ts';
import { regroupProblem } from '../src/schema/legacy-math/regroup-source.ts';
import type { MathBlank } from '../src/schema/legacy-math/model.ts';

const result=(s:string)=>decimalSteps(s)?.result;
assert.equal(result('0.1+0.2'),'0.3');
assert.equal(result('1.46×3.5−1.46'),'3.65');
assert.equal(result('50.4×1.9−1.8'),'93.96');
assert.equal(result('2.73×(100−1)'),'270.27');
assert.equal(result('22.5÷(1.3−0.1)'),'18.75');
assert.equal(result('(0.32+0.18)÷(0.3−0.2)'),'5');
assert.equal(result('0.6×0.6+0.4×1.6'),'1');
assert.equal(result('0.00÷56.32'),'0');
assert.equal(exactStep('0.1','×','0.000001'),'0.0000001');
for(const s of ['(2+4)3','1÷3','1.05÷0','0.1−0.2','(1.2+0.1','3+×4','4(3+2)','1..2+1','(2.5+1)(1+2)','00.2+1','1+2)'])
  assert.equal(result(s),undefined);
const val=(label:string):MathBlank=>({kind:'decimalKeys',label,mode:'等值'});
for(const [law,numbers,n,reverse] of [
  ['乘法交换律',[.7,1.2],'0.84',false],['乘法结合律',[.8,.5,.4],'0.16',false],
  ['左分配',[.5,2.4,3.6],'3',false],['乘法分配律',[7.2,2.8,8.4],'84',true]
] as const){
  const t=operationLawTool.parse({kind:'operationLaw',law,numbers,decimal:true,reverse:reverse||undefined});
  const {first,last}=lawWork(t);
  const demo=[first+'＝'+last,'两边都是'+n];
  const name=law==='左分配'?'乘法分配律':law;
  const b: MathBlank[]=[val('左'),val('右'),{kind:'choice',label:'符号',choices:['＞','＝','＜']},
    {kind:'choice',label:'名称',choices:['乘法交换律','乘法结合律','乘法分配律']}];
  assert.equal(operationLawProblem(t,b,demo,[[n],[n],['＝'],[name]],false),undefined);
  assert.ok(operationLawProblem(t,b,demo,[[n],['0'],['＝'],[name]],false));
  const terms=last.match(/\d+(?:\.\d+)?/g)!;
  assert.equal(operationLawProblem(t,terms.map(val),demo,terms.map(k=>[k]),false),undefined);
  assert.ok(operationLawProblem(t,terms.map(val),demo,terms.map(()=>['0']),false));
}
for(const expression of ['0.25×4.78×4','0.5×2.33×8','0.8×0.25×0.4×12.5','0.034×0.5×0.6','3×4.8×5']){
  const {pairs,total,best,choices}=groupWork(expression)!;
  assert.equal(result(expression),total);
  for(const p of pairs){
    assert.equal(result(p.line),p.value);
    assert.equal(result(p.rest),total);
  }
  const order=[...new Set([best.line,...choices])];
  const keys=[order,order.map(s=>result(s)!),order.map(()=>total)];
  const blanks:MathBlank[]=[{kind:'choice',label:'先算',choices},val('这一步'),val('积')];
  const demo=[best.line+'＝'+best.value,best.rest+'＝'+total];
  assert.equal(regroupProblem({kind:'regroup',expression},blanks,demo,keys,true),undefined);
  keys[1][0]='987';
  assert.ok(regroupProblem({kind:'regroup',expression},blanks,demo,keys,true));
}
assert.equal(groupWork('0.25×4.78×4')?.best.value,'1');
console.log('小数运算律、任意连乘首步与精确脱式通过');
