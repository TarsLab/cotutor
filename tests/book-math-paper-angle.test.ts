/** 从不同角落折出的邻角关系相同。周角从两侧画都保留整周，和还未转动分开。 */
import assert from 'node:assert/strict';
import {arcDemo,constructionInk,paperArcMark,readConstruction} from '../src/schema/legacy-math/paper-angle.ts';
import {paperAngleProblem} from '../src/schema/legacy-math/paper-angle-source.ts';
for(let face=0;face<4;face++){
  const angles=Array.from({length:6},(_,i)=>paperArcMark('折角',constructionInk(face,i)));
  assert.deepEqual(angles,[undefined,undefined,'45°','135°','45°','45°']);
}
for(let face=0;face<=1;face++) for(let n=0;n<=360;n++){
  assert.equal(paperArcMark('整转',constructionInk(face,n)),n+'°');
}
for(const [face,n] of [[-1,3],[2,90],[0,361],[1,1.5],[1,-3]])assert.equal(readConstruction('整转',constructionInk(face,n)),undefined);
for(const mode of ['折角','整转'] as const){
  const key=mode==='折角'?'135°':'360°';
  const t={kind:'paperAngle' as const,mode},b={kind:'paperArc' as const,mode,label:'标角'};
  assert.equal(paperAngleProblem(t,[b],arcDemo(mode),[[key]]),undefined);
  assert.ok(paperAngleProblem(t,[b],arcDemo(mode),[['0°']]));
}
console.log('四种折叠方向、两种转动方向及整周边界通过');
