/** 反求时先还原份数。原图未知量不可作为条件重复出现，不能用米核对平方米。 */
import assert from 'node:assert/strict';
import {areaNumbersWork,type AreaNumbers} from '../src/schema/legacy-math/area-numbers.ts';
import {areaNumbersTool,areaNumbersProblem} from '../src/schema/legacy-math/area-numbers-source.ts';
const examples:[AreaNumbers,string][]=[
  [{kind:'areaNumbers',name:'平行四边形',unit:'厘米',bottom:'21.5',rise:'9.8'},'210.7'],
  [{kind:'areaNumbers',name:'三角形',unit:'厘米',bottom:'120',rise:'39.8'},'2388'],
  [{kind:'areaNumbers',name:'三角形',unit:'米',bottom:'22',area:'176'},'16'],
  [{kind:'areaNumbers',name:'梯形',unit:'米',top:'36',bottom:'120',rise:'135'},'10530'],
  [{kind:'areaNumbers',name:'梯形',unit:'厘米',top:'4.5',rise:'3',area:'15'},'5.5'],
  [{kind:'areaNumbers',name:'梯形',unit:'厘米',top:'4.5',bottom:'5.5',area:'15'},'3'],
  [{kind:'areaNumbers',name:'正方形',unit:'米',bottom:'1.9'},'3.61'],
  [{kind:'areaNumbers',name:'长方形',unit:'分米',bottom:'2.5',rise:'1.8'},'4.5'],
];
for(const [t,key] of examples){
  assert.ok(areaNumbersTool.safeParse(t).success);
  const v=areaNumbersWork(t)!;
  assert.equal(v.value,key);
  const b={kind:'decimalKeys' as const,mode:'等值' as const,label:v.ask,suffix:v.suffix};
  assert.ok(!areaNumbersProblem(t,[b],v.demo,[[key]]));
  assert.ok(areaNumbersProblem(t,[{...b,suffix:'千克'}],v.demo,[[key]]));
}
for(const changes of [{top:'3'},{area:'4'},{bottom:'0'},{bottom:undefined},{bottom:'0.0'}])
  assert.ok(!areaNumbersTool.safeParse({...examples[0][0],...changes}).success);
assert.ok(!areaNumbersTool.safeParse({...examples[3][0],bottom:'36'}).success);
