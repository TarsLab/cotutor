/** 核对四片各归其位，特别验证绕角转时中心的横向变化及中途弧线。 */
import assert from 'node:assert/strict';
import {cardWork,cardPosition,type CardMover} from '../src/schema/legacy-math/card-mover.ts';
import {cardMoverProblem} from '../src/schema/legacy-math/card-mover-source.ts';
for(const picture of ['花鸟','熊猫'] as const){
  const got=new Set<number>();
  for(let index=1;index<=4;index++){
    const t:CardMover={kind:'cardMover',index,picture},{keys,demo,goal,delta,dest,rot}=cardWork(t);
    got.add(dest);
    const {x,y,a}=cardPosition(t,4);
    assert.deepEqual([x,y],goal);
    assert.equal((a+90*rot)%360,0);
    assert.equal(a,delta);
    assert.equal(keys[2],String(picture==='花鸟'?[2,3,4,2][index-1]:3));
    const blanks=keys.map((_,i)=>i===2?{kind:'digits' as const,label:'格数'}:{kind:'choice' as const,label:'转动',choices:['方向','位置']});
    assert.equal(cardMoverProblem(t,blanks,demo,keys.map(k=>[k])),undefined);
    assert.ok(cardMoverProblem(t,blanks,demo,keys.map(()=>['1'])));
  }
  assert.equal(got.size,4);
}
const c:CardMover={kind:'cardMover',picture:'花鸟',index:1};
assert.deepEqual(cardPosition(c,2),{x:1,y:0,a:90});
assert.ok(cardPosition(c,1.5).y<-.2);
