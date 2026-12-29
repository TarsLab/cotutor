/** 不同转法可以到达同一点。逐格验算钟面，核对钟摆、风车与各种旋转重合角。 */
import assert from 'node:assert/strict';
import {dialWork,dialStep,rotationalOrders,rotationOptions,type SpinDial} from '../src/schema/legacy-math/spin-dial.ts';
import {spinDialTool,spinDialProblem} from '../src/schema/legacy-math/spin-dial-source.ts';
const dial=(task:SpinDial['task'])=>spinDialTool.parse({kind:'spinDial',task});
for(let f=1;f<=12;f++)for(let d=30;d<360;d+=30){
  const to=(f+d/30)%12||12;
  const t=dial({item:'指针',from:f,to}),u=dial({item:'指针',from:f,degrees:d});
  const {keys,demo}=dialWork(t);
  assert.equal(dialWork(u).keys[0][0],String(to));
  assert.equal(keys[0][0],String(d));
  assert.equal(spinDialProblem(t,[{label:'转角',kind:'digits'}],demo,keys),undefined);
  assert.ok(spinDialProblem(t,[{label:'转角',kind:'digits'}],demo,[['4']]));
  assert.equal(dialStep(t,2),d);
  for(const a of [d,d-360]){
    const [dirs,angles]=rotationOptions(a);
    dirs.forEach((x,j)=>assert.equal((360+(x==='顺'?1:-1)*Number(angles[j]))%360,d));
  }
}
for(const [i,side] of (['左','右'] as const).entries())
  assert.equal(dialWork(dial({item:'钟摆',side})).keys[0][0],'顺逆'[i]);
for(const [i,shape] of (Object.keys(rotationalOrders) as (keyof typeof rotationalOrders)[]).entries()){
  const t=dial({item:'重合',shape});
  assert.deepEqual([1,2,3,4].map(x=>dialStep(t,x)),[0,90,180,360]);
  assert.equal(dialWork(t).keys[0][0],['180°、360°','90°、180°、360°','360°','180°、360°','90°、180°、360°'][i]);
}
const wind=dial({item:'风车',from:0,to:3}),{demo,keys}=dialWork(wind);
assert.deepEqual(keys,[['逆','顺'],['90','270']]);
const blanks=[{kind:'choice' as const,label:'方向',choices:['顺','逆']},{kind:'digits' as const,label:'角度'}];
assert.ok(spinDialProblem(wind,blanks,demo,keys));
assert.equal(spinDialProblem(wind,blanks,demo,keys,true),undefined);
assert.deepEqual(dialWork(dial({item:'花瓣',number:2})).keys,[['顺','逆'],['180','180']]);
for(const task of [{item:'指针',from:12,to:1,degrees:30},{item:'指针',from:1},{item:'风车',from:1,to:1}])
  assert.equal(spinDialTool.safeParse({kind:'spinDial',task}).success,false);
