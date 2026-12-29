/** 未记录不作零。正负数、零、输入一半的小数和两条独立的平均数分别验证。 */
import assert from 'node:assert/strict';
import {weekInk,readWeek,weekSummary,weekCalculation} from '../src/schema/legacy-math/local-week.ts';
const row=['0','1','2','3','4','5','6','-5','-1','0','-2','-3','-3','-0.01','3','-2'];
assert.deepEqual(readWeek(weekInk(row)),row);
assert.equal(weekCalculation(row,0),'21÷7＝3℃');
assert.equal(weekCalculation(row,1),'-14.01÷7≈-2℃');
assert.ok(weekSummary(weekInk(row)).includes('孩子记的平均数为-2'));
for(const partial of ['','-','0.','-2.']){
  row[0]=partial;
  assert.deepEqual(readWeek(weekInk(row)),row);
  assert.equal(weekCalculation(row,0),undefined);
}
assert.equal(readWeek([[[1,1]],[[1,2]]]),undefined);
assert.equal(readWeek([[[17,1]]]),undefined);
assert.equal(readWeek([[[1,10],[1,11]]]),undefined);
