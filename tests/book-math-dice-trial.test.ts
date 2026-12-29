/** 用所有有序对验证掷两枚的规则，非典型投掷也能作图。枚举所有按点数和给双方分组的设计。 */
import assert from 'node:assert/strict';
import {barInk} from '../src/schema/legacy-math/bar-chart.ts';
import {diceExample,diePairs,readRolls,readRules,rollInk,rollMismatch,rollPaperMark,rulesInk,scoreFor,shownRolls,
  simulateRoll,sumCounts,sums,trialChart} from '../src/schema/legacy-math/dice-trial.ts';
assert.deepEqual(sumCounts(diePairs),[1,2,3,4,5,6,5,4,3,2,1]);
assert.equal(scoreFor(diePairs).first,24);
assert.equal(scoreFor(diePairs).second,12);
assert.deepEqual(simulateRoll(()=>0),[1,1]);
assert.deepEqual(simulateRoll(()=>.999),[6,6]);
assert.equal(readRolls([[[0,2]]]),undefined);
assert.equal(readRules([[[1,1]],[[1,1]]]),undefined);
assert.equal(readRules(rulesInk([3,3])),undefined);
assert.equal(readRolls(rollInk(Array(361).fill([1,2]))),undefined);
for(const mode of ['游戏','画图'] as const){
  const {keys}=diceExample(mode);
  assert.equal(rollPaperMark({content:'点数'},rollInk(shownRolls)),keys[0]);
  assert.deepEqual(rollMismatch({kind:'diceTrial',mode},keys),[]);
}
const unusual=Array(360).fill([6,6]),n=sumCounts(unusual);
assert.equal(rollPaperMark({content:'条形图'},barInk(n)),n.join('、'));
assert.equal(rollPaperMark({content:'条形图'},barInk(n.slice(1))),undefined);
assert.equal(trialChart(n).step,36);
assert.deepEqual(rollMismatch({kind:'diceTrial',mode:'游戏'},[n.join('、'),'0','360']),[]);
assert.deepEqual(rollMismatch({kind:'diceTrial',mode:'画图'},[n.join('、'),n.join('、')]),[]);
assert.deepEqual(rollMismatch({kind:'diceTrial',mode:'画图'},[n.join('、'),n.reverse().join('、')]),[1]);
let fair=0;
for(let bits=1;bits<2048;bits++){
  const target=sums.filter((_,i)=>bits&(1<<i));
  let count=0;
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)if(target.includes(a+b))count++;
  const same=rollPaperMark({content:'规则'},rulesInk(target))==='双方等可能';
  assert.equal(same,count===18);
  if(same)fair++;
}
assert.equal(fair,130);
assert.equal(rollPaperMark({content:'规则'},rulesInk([3,5,7,9,11])),'双方等可能');
