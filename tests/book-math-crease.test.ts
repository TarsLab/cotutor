/** 两次对折共八种选择。同向对折时是否先打开影响条数，换方向对折时不影响。 */
import assert from 'node:assert/strict';
import {creaseLines,creaseWork,foldWays} from '../src/schema/legacy-math/crease.ts';
import {creaseProblem} from '../src/schema/legacy-math/crease-source.ts';
for(const paper of ['长方形','正方形'] as const){
  const t={kind:'crease' as const,paper}, {keys,demo}=creaseWork(t);
  const fields=foldWays.map(choices=>({kind:'choice' as const,choices,label:'折法'}));
  assert.equal(keys[0].length,paper==='长方形'?2:4);
  assert.equal(creaseProblem(t,fields,demo,keys,true),undefined);
  assert.ok(creaseProblem(t,fields,demo,keys));
  for(const a of foldWays[0])for(const b of foldWays[1])for(const c of foldWays[2]){
    const {horizontal:h,vertical:v}=creaseLines([a,b,c]);
    assert.equal(h.length+v.length,a!==c?2:b==='先展开'?1:3);
    const match=keys[0].some((x,i)=>x===a&&keys[1][i]===b&&keys[2][i]===c);
    assert.equal(match,paper==='长方形'?a===c&&b==='保持折好':a!==c);
  }
}
console.log('折痕的展开、重叠和所有方向组合通过');
