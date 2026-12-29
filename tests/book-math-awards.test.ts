/** 用两班合成名单检查同名去重、换序和串班。序号对不上也要认出两项都参加的人。 */
import assert from 'node:assert/strict';
import { awardsTool,awardsProblem } from '../src/schema/legacy-math/awards-source.ts';
import { awardGroups,type Awards } from '../src/schema/legacy-math/awards.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

const endings=Array.from('春夏秋冬东西南北日月星光');
const first={event:'模型',names:endings.map((c,i)=>({name:'甲'+c,room:(i%2?2:1) as 1|2}))};
const info={kind:'awards',events:[first]} as const;
const b={kind:'digits',label:'人数'} as const;
assert.ok(awardsTool.safeParse(info).success);
assert.ok(!awardsTool.safeParse({...info,room:1}).success);
assert.ok(!awardsTool.safeParse({...info,events:[{...first,names:first.names.slice(1)}]}).success);
for(let common=0;common<=12;common++){
  const second={event:'绘画',names:first.names.map((item,i)=>i<common?item:{...item,name:'乙'+endings[i]}).reverse()};
  for(const room of [1,2] as const){
    const t:Awards={...info,events:[first,second],room};
    const same=room===1?Math.ceil(common/2):Math.floor(common/2);
    assert.ok(awardsTool.safeParse(t).success);
    assert.equal(awardGroups(t,room).common.length,same);
    assert.equal(awardsProblem(t,[b,b,b],[['6'],['6'],[String(12-same)]]),undefined);
    assert.ok(awardsProblem(t,[b,b,b],[['5'],['6'],[String(12-same)]]));
    if(same)assert.ok(awardsProblem(t,[b,b,b],[['6'],['6'],['12']]));
    assert.ok(!awardsTool.safeParse({...t,events:[first,first]}).success);
    const other=second.names.slice();
    other[0]={...first.names[0],room:2};
    assert.ok(!awardsTool.safeParse({...t,events:[first,{...second,names:other}]}).success);
    assert.equal(mathDrawing({tool:t,prompt:'按班核对',blanks:[],lines:1}).frames.length,8);
  }
}
console.log('跨项目获奖人数、序号改变和重名核对通过');
