/** 分开核对长度、质量、面积、速度和万亿改写，复名数中小单位的量不能多算原有的整份。 */
import assert from 'node:assert/strict';
import {metricChangeProblem,metricChangeTool} from '../src/schema/legacy-math/metric-change-source.ts';
import {changeWork} from '../src/schema/legacy-math/metric-change.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';
const b:MathBlank={kind:'decimalKeys',mode:'等值',label:'换算'};
for(const [value,from,to,whole,key] of [['80','厘米','米',undefined,'0.8'],['40','千克','吨',8,'8.04'],
  ['195','米','千米',42,'42.195'],['0.86','平方米','平方分米',undefined,'86'],['44','公顷','平方千米',undefined,'0.44'],
  ['340','米/秒','千米/秒',undefined,'0.34'],['60.06','亿','',undefined,'6006000000'],['13','厘米','分米',undefined,'1.3'],
  ['2.3','千克','克',undefined,'2300'],['0.05','分米','米',1,'1.005']] as const){
  const t=metricChangeTool.parse({kind:'metricChange',value,from,to,whole});
  const {line,result}=changeWork(t);
  assert.equal(result,key);
  assert.equal(metricChangeProblem(t,[b],[line],[[key]]),undefined);
  assert.ok(metricChangeProblem(t,[b],[line],[['0']]));
  assert.equal(mathDrawing({tool:t,blanks:[b],prompt:'换单位',lines:1}).frames.length,5+Number(!!whole));
}
for(const [value,from,to,whole] of [['100','厘米','米',1],['100','米','米'],['0.3','千米','克'],['30','米','厘米',5]])
  assert.equal(metricChangeTool.safeParse({kind:'metricChange',value,from,to,whole}).success,false);
console.log('十进制与复名数换算过关');
