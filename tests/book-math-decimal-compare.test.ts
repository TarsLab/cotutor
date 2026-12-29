/** 千分位的第一处不同、补零相等、不同单位大小倒转和相同单位下的大数都按串对齐。 */
import assert from 'node:assert/strict';
import {metricShift,metricUnits,shiftDecimal,compareDecimals} from '../src/schema/legacy-math/metric.ts';
import {decimalCompareTool,decimalCompareProblem} from '../src/schema/legacy-math/decimal-compare-source.ts';
import {compareColumns} from '../src/schema/legacy-math/decimal-compare.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';
for(const [l,r,u,v,to,d] of [['0.51','0.509','','','','＞'],['4.300','4.3','','','','＝'],['0.458','0.54','','','','＜'],
 ['3.61','362','米','厘米','厘米','＜'],['284','0.284','克','千克','克','＝'],['1480','1.5','米','千米','米','＜'],
 ['70','0.7','克','千克','克','＜'],['570','5.70','厘米','米','米','＝'],['1.374','1.3','','','','＞']] as const){
  const t=decimalCompareTool.parse({kind:'decimalCompare',to,items:[{value:l,unit:u},{value:r,unit:v}]});
  const {sign,diff,converted,line}=compareColumns(t);
  assert.equal(sign,d);assert.equal(diff<0,d==='＝');
  const b:MathBlank={kind:'choice',label:'比大小',choices:['＞','＜','＝']};
  assert.equal(decimalCompareProblem(t,[b],[line],[[d]]),undefined);
  assert.ok(decimalCompareProblem(t,[b],[line],[['?']]));
  assert.equal(mathDrawing({tool:t,blanks:[b],lines:1,prompt:'比一比'}).frames.length,4+Number(converted));
}
assert.equal(shiftDecimal('2.500',1),'25');
assert.equal(shiftDecimal('0.009',3),'9');
assert.equal(shiftDecimal('0.009',1,true),'0.09');
assert.equal(shiftDecimal('80',-2,true),'0.80');
assert.equal(shiftDecimal('0.000',-8),'0');
assert.equal(shiftDecimal('15',-4),'0.0015');
assert.equal(metricShift('米','千克'),undefined);
assert.equal(metricShift('公顷','平方分米'),6);
assert.equal(metricShift('千米/秒','米/分'),undefined);
for(const a of metricUnits)for(const b of metricUnits){
  const n=metricShift(a,b);
  if(n===undefined)continue;
  assert.equal(shiftDecimal(shiftDecimal('3004.1101',n),-n),'3004.1101');
}
for(let i=1;i<=2000;i++){
  const s=(i/1000).toFixed(3);
  assert.equal(compareDecimals(s,String(i/1000)),0);assert.equal(compareDecimals(s,String((i-1)/1000)),1);
}
console.log('大小比较、换算和小数点移位过关');
