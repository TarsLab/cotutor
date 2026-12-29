/** 整个滑动范围内每根杆的长度不变。固定底边后，三角形和装了斜撑的四边形都不应被拉歪。 */
import assert from 'node:assert/strict';
import {frameState,frameAnswer,type BraceFrame} from '../src/schema/legacy-math/brace-frame.ts';
import {braceFrameProblem} from '../src/schema/legacy-math/brace-frame-source.ts';
import {between} from '../src/schema/legacy-math/straight.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(const mode of ['小棒','围栏'] as const){
  const t:BraceFrame={kind:'braceFrame',mode};
  const {choices,line,key}=frameAnswer(t),b={kind:'choice' as const,choices,label:'哪一个'};
  assert.equal(braceFrameProblem(t,[b],[line],[[key]]),undefined);
  assert.ok(braceFrameProblem(t,[b],[line],[choices.filter(s=>s!==key)]));
  assert.equal(mathDrawing({tool:t,prompt:'拉一拉',blanks:[b],lines:1}).frames.length,6);
  const home=frameState(t,0);
  for(let i=-100;i<=100;i++){
    const {left,right}=frameState(t,i/100);
    for(const ps of [left,right]){
      for(const [j,p] of ps.entries()){
        assert.ok(Math.abs(between(p,ps[(j+1)%ps.length])-169)<1e-7);
        assert.ok(p[0]>10&&p[0]<790&&p[1]>30&&p[1]<288);
      }
    }
    assert.deepEqual(frameState(t,i/100,true).right,home.right);
    if(mode==='小棒')assert.deepEqual(left,home.left);
    else assert.deepEqual(right,home.right);
    if(i!==0)assert.notDeepEqual(mode==='小棒'?right:left,mode==='小棒'?home.right:home.left);
  }
}
console.log('三角框、活动四边框和斜撑围栏通过');
