/** 数线要允许任意次改点，落在刻度中点也能精确重开。未标完和越界都不能被当作完整的一组。 */
import assert from 'node:assert/strict';
import {onTrack,scalePointsMark,trackInk,trackPitch,trackPoints,trackResult} from '../src/schema/legacy-math/decimal-track.ts';
import {decimalTrackTool,decimalTrackProblem} from '../src/schema/legacy-math/decimal-track-source.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';
for(const [end,values,sign] of [[500,['0.4','1.6','2.3','3.85'],undefined],[40,['0.4','0.04'],'＞'],
  [40,['0.28','0.3'],'＜'],[40,['0.09','0.12'],'＜']] as const){
  const t=decimalTrackTool.parse({kind:'decimalTrack',end,values,compare:sign?true:undefined});
  const b:MathBlank={kind:'scalePoints',end,values:[...values],label:'标出各数'};
  const fields:MathBlank[]=[b];
  const r=trackResult(t),keys=[[values.join('、')]];
  if(sign){
    fields.push({kind:'choice',label:'比大小',choices:['＜','＞']});keys.push([sign]);
    assert.equal(r.sign,sign);
  }
  assert.equal(decimalTrackProblem(t,fields,[r.demo],keys),undefined);
  assert.ok(decimalTrackProblem(t,fields,[''],keys));
  const ps=values.map(onTrack),ink=trackInk(ps);
  assert.deepEqual(trackPoints(t,ink.reverse()),ps);
  assert.equal(scalePointsMark(t,ink),values.join('、'));
  assert.equal(scalePointsMark(t,ink.slice(1)),undefined);
  assert.equal(scalePointsMark(t,ink.concat([ink[0]])),undefined);
  assert.equal(mathDrawing({tool:t,blanks:fields,lines:1,prompt:'标数'}).frames.length,values.length+2+Number(!!sign));
  for(let n=0;n<=end;n++){
    const row=trackInk([n]);
    if(n%trackPitch(t))assert.equal(trackPoints(t,row),undefined);
    else assert.equal(trackPoints(t,row)?.[0],n);
  }
  for(const ink of [[[[0,0]]],[[[2,1.5]]],[[[2,end+2]]],[[]],[[[2,1],[3,2]]]] as [number,number][][][]){
    assert.equal(trackPoints(t,ink),undefined);
  }
}
for(const values of [['0.04','0.1'],['0.5','0.50'],['0.4','5.5']]){
  assert.equal(decimalTrackTool.safeParse({kind:'decimalTrack',end:500,values}).success,false);
}
console.log('小数数线的半格、整格和改点过关');
