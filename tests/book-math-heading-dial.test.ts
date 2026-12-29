/** 转动面朝方向，检查钟面和地图的转换。北与西之间跨过零的位置，正前方始终是十二点。 */
import assert from 'node:assert/strict';
import {dialKey,dialNames,dialDemo,dialPoint,type HeadingDial} from '../src/schema/legacy-math/heading-dial.ts';
import {headingDialTool,headingDialProblem} from '../src/schema/legacy-math/heading-dial-source.ts';
const test=(t:HeadingDial,expected:number)=>{
  headingDialTool.parse(t);
  const choices=dialNames(t);
  assert.equal(dialKey(t),expected);
  const b={kind:'choice' as const,label:'方向',choices};
  assert.equal(headingDialProblem(t,[b],dialDemo(t),[[choices[expected]]]),undefined);
  assert.ok(headingDialProblem(t,[b],dialDemo(t),[[choices[(expected+1)%choices.length]]]));
};
for(let from=0;from<8;from++){
  test({kind:'headingDial',mode:'对面',from},(from+4)%8);
  if(from%2===0)test({kind:'headingDial',mode:'之间',from},from+1);
  for(const hour of [3,6,9,12] as const)test({kind:'headingDial',mode:'转身',from,hour},(from+hour/3*2)%8);
}
for(let i=0;i<12;i++)test({kind:'headingDial',mode:'读钟点',from:i},i);
assert.equal(dialPoint(3,12)[0],517);
assert.equal(dialPoint(6,12)[1],287);
assert.ok(!headingDialTool.safeParse({kind:'headingDial',mode:'转身',from:4,hour:1}).success);
console.log('八方位、钟点和转身通过');
