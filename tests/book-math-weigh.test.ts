/** 圆盘与扇形表盘的标数、手势和编稿核对共用刻度。石头、盐对应不同替换任务。 */
import assert from 'node:assert/strict';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
import { dialPoint, dialValue, weighDemo, type Boat, type Dial } from '../src/schema/legacy-math/weigh.ts';
import { weighProblem } from '../src/schema/legacy-math/weigh-source.ts';
const tray:Dial = {kind:'dial',unit:'克',capacity:1000,divisions:20,major:2,tick:2};
const spring:Dial = {kind:'dial',unit:'千克',capacity:5,divisions:50,major:10,tick:20};
const person:Dial = {kind:'dial',unit:'千克',capacity:40,divisions:40,major:10,tick:30,arc:true};
for (const [t,n] of [[tray,100],[spring,2],[person,30]] as const) {
  const demo=[n+t.unit], key=[[String(n)]];
  assert.equal(dialValue(t),n);
  assert.equal(weighProblem(t,[{kind:'digits',label:'读数',suffix:t.unit}],demo,key),undefined);
  assert.ok(weighProblem(t,[{kind:'digits',label:'读数'}],demo,key));
  assert.ok(weighProblem(t,[{kind:'digits',label:'读数',suffix:t.unit}],demo,[['17']]));
  assert.equal(weighProblem(t,[],demo,[]),undefined);
  assert.ok(weighProblem({...t,tick:100},[],demo,[]));
  assert.ok(weighProblem({...t,major:3},[],demo,[]));
  const frames = mathDrawing({tool:t,prompt:'读一读',lines:1,blanks:[]}).frames;
  const last = frames[2].action;
  assert.ok(last?.gesture === 'swipe');
  assert.deepEqual(last.to,dialPoint(t,t.tick,t.arc?179:131));
  for (let i=0;i<t.divisions;i++) {
    const [x,y]=dialPoint(t,i,t.arc?187:145);
    assert.ok(x>=0 && y>=0 && x<=800 && y<=340);
  }
}
assert.ok(weighProblem({...spring,tick:23},[],['2.3千克'],[]));
assert.equal(dialValue(tray,1),50);
for (const load of ['大象','盆花'] as const) {
  const t: Boat = {kind:'boat',load};
  assert.equal(weighProblem(t,[],[weighDemo(t)],[]),undefined);
  assert.ok(weighProblem(t,[],['用一个固定块数表示重量'],[]));
  assert.deepEqual(mathDrawing({tool:t,lines:1,prompt:'什么时候一样重',blanks:[]}).frames.map(f=>f.action?.gesture),
    ['swipe','drag','drag','tap',undefined]);
}
for(const [tick,result,grams] of [[16,'0.8','800'],[30,'1.5','1500'],[72,'3.6','3600']] as const){
  const t:Dial={kind:'dial',unit:'千克',capacity:5,divisions:100,major:10,tick,grams:tick===72?'千克和克':'克'};
  const values=tick===72?[result,'3','600']:[result,grams];
  const fields=values.map((_,i)=>i?{kind:'digits' as const,label:'换算',suffix:i+1===values.length?'克':'千克'}:
    {kind:'decimalKeys' as const,label:'质量',mode:'等值' as const,suffix:'千克'});
  assert.equal(weighDemo(t),result+'千克＝'+(tick===72?'3千克600克':grams+'克'));
  assert.equal(weighProblem(t,fields,[weighDemo(t)],values.map(v=>[v])),undefined);
  assert.ok(weighProblem({...t,tick:tick+1},fields,[weighDemo(t)],values.map(v=>[v])));
  assert.ok(weighProblem({...t,arc:true},fields,[weighDemo(t)],values.map(v=>[v])));
  assert.equal(mathDrawing({tool:t,blanks:fields,prompt:'读秤',lines:1}).frames.length,5);
}
console.log('圆盘与扇形秤面读数、船上等量替换通过');
