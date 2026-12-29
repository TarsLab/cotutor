/** 一格和十格要分清。逐项比较每个十等份、百等份，把整米、整元加回时不能挤掉占位零。 */
import assert from 'node:assert/strict';
import { smallUnit,unitsNumber,unitCenter,type DecimalUnits } from '../src/schema/legacy-math/decimal-units.ts';
import { decimalUnitsTool,decimalUnitsProblem } from '../src/schema/legacy-math/decimal-units-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

const fields=['digits','digits','expression','expression'].map(kind=>({kind:kind as 'digits'|'expression',label:'格'}));
let count=0;
for(const parts of [10,100] as const)for(let amount=1;amount<parts;amount++)for(let w=0;w<=9;w++){
  const t:DecimalUnits={kind:'decimalUnits',amount,parts,whole:w||undefined,unit:'米',asks:['分子','分母','不足一','总量']};
  const key=[amount,parts,(amount/parts).toFixed(parts===10?1:2),((w*parts+amount)/parts).toFixed(parts===10?1:2)].map(x=>[String(x)]);
  assert.ok(decimalUnitsTool.safeParse(t).success);
  assert.equal(decimalUnitsProblem(t,fields,key),undefined);
  assert.equal(unitsNumber(t),key[3][0]);
  assert.equal(mathDrawing({tool:t,blanks:fields,prompt:'读图',lines:1}).frames.length,w?5:4);
  const [x,y]=unitCenter(parts,amount-1);
  assert.ok(x>30&&x<780&&y>26&&y<325);
  assert.equal(smallUnit(t),parts===10?'分米':'厘米');
  key[2].push('0.999');
  assert.ok(decimalUnitsProblem(t,fields,key));count++;
}
const four:DecimalUnits={kind:'decimalUnits',unit:'元',parts:100,amount:4,asks:['总量']};
assert.equal(unitsNumber(four),'0.04');
assert.equal(smallUnit(four),'分');
assert.ok(decimalUnitsProblem(four,[fields[2]],[['0.4']]));
assert.ok(!decimalUnitsTool.safeParse({...four,amount:100}).success);
assert.ok(!decimalUnitsTool.safeParse({...four,unit:'分米'}).success);
assert.equal(smallUnit({...four,unit:'分米',parts:10}),'厘米');
console.log('核对 '+count+' 组大单位、计数单位与分数、小数的对应关系');
