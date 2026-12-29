/** 整秒位置之差应与该秒的路程成正比。最后一秒走的距离不能当成全程。 */
import assert from 'node:assert/strict';
import {fallData} from '../src/schema/legacy-math/fall-intervals.ts';
import {fallIntervalsProblem,fallIntervalsTool} from '../src/schema/legacy-math/fall-intervals-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(const seconds of [2,3,4]){
  const t=fallIntervalsTool.parse({kind:'fallIntervals',seconds,firstDM:49,deltaDM:98});
  const w=fallData(t);
  assert.deepEqual(w.meters,['4.9','14.7','24.5','34.3'].slice(0,seconds));
  assert.equal(w.height,String(49*seconds*seconds/10));
  const blanks=w.keys.map(()=>({kind:'decimalKeys' as const,mode:'等值' as const,label:'距离',suffix:'米'}));
  assert.equal(fallIntervalsProblem(t,blanks,w.demo,w.keys.map(s=>[s])),undefined);
  assert.ok(fallIntervalsProblem(t,blanks,w.demo,w.meters.map(s=>[s])));
  assert.equal(mathDrawing({tool:t,prompt:'看位置',lines:2,blanks}).frames.length,seconds+2);
  for(let j=1;j<=100*seconds;j++)assert.ok(w.y(j/100)>w.y((j-1)/100));
  w.meters.forEach((s,i)=>assert.ok(Math.abs((w.y(i+1)-w.y(i))/259*Number(w.height)-Number(s))<1e-8));
}
console.log('逐秒距离、累计高度与下落位置通过');
