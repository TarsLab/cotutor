/** 检查剪纸小数、周长和面积不能对调，两种分割按同一块面积验算。 */
import assert from 'node:assert/strict';
import {areaLettersTool,areaLettersProblem} from '../src/schema/legacy-math/area-letters-source.ts';
import {areaRelations,areaTasks} from '../src/schema/legacy-math/area-letters.ts';
import {letterMatches} from '../src/schema/legacy-math/letters.ts';
for(const task of areaTasks){
  const parsed=areaLettersTool.parse({kind:'areaLetters',task,length:task==='剪纸'?'5.6':undefined});
  const {demo,keys}=areaRelations(parsed);
  if(task==='剪纸'){
    assert.equal(keys[0],'16.8');
    const b=[{kind:'decimalKeys' as const,label:'面积',mode:'等值' as const}];
    assert.ok(!areaLettersProblem(parsed,b,demo,[keys]));
    assert.ok(areaLettersProblem(parsed,b,demo,[['168']]));
  }
  if(task==='正方形'||task==='长方形'){
    const b=keys.map(()=>({kind:'letterKeys' as const,label:'式子',mode:'等值' as const,letters:'ab'}));
    assert.ok(!areaLettersProblem(parsed,b,demo,keys.map(x=>[x])));
    assert.ok(areaLettersProblem(parsed,b,demo,keys.map(x=>[x]).reverse()));
  }
  if(task==='四块合并')assert.ok(letterMatches('等值','a²+2ab+b²',keys[1]));
  if(task==='两块合并')assert.ok(letterMatches('等值','ac+bc',keys[0]));
}
for(const [task,length] of [['剪纸','0'],['剪纸','4.23'],['剪纸',undefined],['左块','9']])
  assert.ok(!areaLettersTool.safeParse({kind:'areaLetters',task,length}).success);
