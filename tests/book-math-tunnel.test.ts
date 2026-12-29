/** 车头、车尾在入口和出口的四个位置及连续移动。车头出洞时车尾还差一段车长。 */
import assert from 'node:assert/strict';
import {entrance,exit,trainDemo,trainLength,trainMoments,trainPosition} from '../src/schema/legacy-math/tunnel.ts';
import {tunnelProblem} from '../src/schema/legacy-math/tunnel-source.ts';
assert.equal(trainPosition(0).nose,entrance);
assert.equal(trainPosition(1).tail,entrance);
assert.equal(trainPosition(2).nose,exit);
assert.equal(trainPosition(2).tail,exit-trainLength);
assert.equal(trainPosition(3).tail,exit);
assert.equal(trainPosition(3).nose-trainPosition(0).nose,exit-entrance+trainLength);
for(let i=0;i<=300;i++){
  const {nose,tail}=trainPosition(i/100);
  assert.equal(nose-tail,trainLength);
  if(i)assert.ok(nose>trainPosition((i-1)/100).nose);
}
const t={kind:'tunnel' as const},blanks=['开始','结束'].map(label=>({label,kind:'choice' as const,choices:trainMoments}));
for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  const issue=tunnelProblem(t,blanks,trainDemo,[[trainMoments[i]],[trainMoments[j]]]);
  assert.equal(!issue,i===0&&j===3);
}
console.log('火车移动与完整通过隧道的起止时刻通过');
