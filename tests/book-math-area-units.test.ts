/** 换算验证一大单位的平铺和多单位的换算。泳池每行数与行数不同。 */
import assert from 'node:assert/strict';
import {tilePlan,type AreaUnits} from '../src/schema/legacy-math/area-units.ts';
import {areaUnitsTool,areaUnitsProblem} from '../src/schema/legacy-math/area-units-source.ts';
for(const [from,count,to,expected,across,rows] of [
  ['公顷',1,'平方米','10000',100,100],['公顷',1,'小方块','100',10,10],['公顷',1,'泳池','8',2,4],
  ['平方千米',5,'公顷','500',10,10],['平方米',12000000,'平方千米','1200|12',10,10],
  ['平方米',80000,'公顷','8',100,100],
] as const){
  const t:AreaUnits={kind:'areaUnits',count,from,to};
  assert.ok(areaUnitsTool.safeParse(t).success);
  const a=tilePlan(t)!;
  assert.deepEqual([a.work.join('|'),a.across,a.rows],[expected,across,rows]);
  const blanks=a.work.map((_,i)=>({kind:'decimalKeys' as const,label:'换算',mode:'等值' as const,suffix:i===a.work.length-1?a.suffix:'公顷'}));
  assert.ok(!areaUnitsProblem(t,blanks,a.demo,a.work.map(k=>[k])));
  assert.ok(areaUnitsProblem(t,blanks,a.demo,a.work.map(k=>[k+'0'])));
}
for(const [from,count,to] of [['公顷',2,'泳池'],['平方米',12000,'公顷'],['公顷',7,'公顷'],['平方米',1,'小方块']])
  assert.ok(!areaUnitsTool.safeParse({kind:'areaUnits',from,count,to}).success);
