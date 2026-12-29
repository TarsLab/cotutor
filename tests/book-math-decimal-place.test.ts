/** 同一数字换位、同一单位的局部份数与总份数分别核对。包括十分位为零和末尾零。 */
import assert from 'node:assert/strict';
import {decimalPlaceTool,decimalPlaceProblem} from '../src/schema/legacy-math/decimal-place-source.ts';
import {columnInfo,placeExample} from '../src/schema/legacy-math/decimal-place.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';
for(const [value,power,place,valueOf] of [['20.04',1,'十位','20'],['5.42',-2,'百分位','0.02'],
  ['0.25',-1,'十分位','0.2'],['0.672',-3,'千分位','0.002'],['20000.0002',-4,'万分位','0.0002']] as const){
  const t=decimalPlaceTool.parse({kind:'decimalPlace',value,focus:[power],asks:['数位','表示']});
  const {line,answers}=placeExample(t,power);
  assert.deepEqual(answers,[place,valueOf]);
  const blanks:MathBlank[]=[{kind:'choice',label:'在哪一位',choices:['个位',place]},{kind:'decimalKeys',mode:'等值',label:'表示'}];
  assert.equal(decimalPlaceProblem(t,blanks,[line],[[place],[valueOf]]),undefined);
  assert.ok(decimalPlaceProblem(t,blanks,[line],[[place],['2']]));
  assert.equal(mathDrawing({tool:t,blanks,lines:1,prompt:'填一填'}).frames.length,4);
}
assert.equal(columnInfo('0.202',-2).represented,'0');
assert.equal(columnInfo('0.320',-3).total,'320');
const t={kind:'decimalPlace',value:'0.32',focus:[-2],total:true,asks:['共有']};
assert.deepEqual(placeExample(decimalPlaceTool.parse(t),-2).answers,['32']);
for(const patch of [{focus:[-1]},{focus:[-3]},{value:'3'},{value:'0.003'},{total:undefined}]){
  assert.equal(decimalPlaceTool.safeParse({...t,...patch}).success,false);
}
console.log('从数位读计数单位、区分当前位和全部份数过关');
