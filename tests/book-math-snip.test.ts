/** 穷举一刀剪纸的所有落点和保留方向。反向下剪、换一角剪都可以，切去整条边的梯形不作三角形。 */
import assert from 'node:assert/strict';
import { cutModes, cutInk, cutMark, readCut, sampleCut, square, rim, dividePaper, slidePiece } from '../src/schema/legacy-math/snip.ts';
import { snipProblem } from '../src/schema/legacy-math/snip-source.ts';
import { mathDrawing, mathMark, type MathBlank } from '../src/schema/legacy-math/model.ts';
import type { Point } from '../src/schema/book-lesson-story.ts';

function area(p:Point[]) {
  return p.reduce((sum,[x,y],i)=>{
    const [u,v]=p[(i+1)%p.length];
    return sum+x*v-y*u;
  },0)/2;
}
const fields:MathBlank[]=[{kind:'cut',label:'选一块留下'},{kind:'digits',label:'有几个角'}];
let cuts=0;
const valid=[0,0,0];
for(const a of rim.keys()) for(const b of rim.keys()){
  const cut=dividePaper(a,b);
  assert.equal(cutMark(cutInk([a,b])),undefined);
  if(!cut){
    assert.equal(readCut(cutInk([a,b,1])),undefined);
    continue;
  }
  cuts++;
  const {parts,mode,shift}=cut;
  assert.equal(area(parts[0])+area(parts[1]),area(square));
  assert.ok(parts.every(p=>area(p)>0));
  for(const side of [0,1]){
    const p=parts[side], coords=slidePiece(p,shift[side]);
    assert.ok(coords.every(([x,y])=>x>0&&x<800&&y>0&&y<340));
    const ink=cutInk([a,b,side]);
    assert.deepEqual(readCut(ink)?.cut?.parts[side],p);
    const mark=mathMark(fields[0],ink);
    assert.equal(mark,cutMark(cutInk([b,a,1-side])));
    if(parts[1-side].length!==3) assert.equal(mark,'剪下了四边形');
    else {
      const i=cutModes.indexOf(mode);
      assert.equal(mark,mode);
      assert.equal(p.length,i+3);
      valid[i]++;
    }
  }
}
assert.equal(cuts,84);
assert.deepEqual(valid,[8,32,32]);
for (const mode of cutModes) {
  const tool={kind:'snip',mode} as const;
  const {a,b,kept}=sampleCut(tool);
  const demo=['还剩'+kept.length+'个角'];
  const keys=[[mode],[String(kept.length)]];
  assert.equal(cutMark(cutInk([a,b,1])),mode);
  assert.equal(snipProblem(tool,fields,demo,keys),undefined);
  assert.ok(snipProblem(tool,fields,demo,[[mode],['2']]));
  assert.ok(snipProblem(tool,fields,['还剩6个角'],keys));
  const frames=mathDrawing({tool,lines:1,prompt:'剪去一个角',blanks:fields}).frames;
  assert.equal(frames.length,4);
  assert.deepEqual(frames[0].action?.from,rim[a]);
  const first=frames[0].action;
  assert.ok(first?.gesture==='swipe');
  assert.deepEqual(first.to,rim[b]);
}
for(const row of [[],[0],[0,3,0],[0,6,-1],[-1,4,0],[12,4,0],[0,6,2],[0,6,1.25],[0,6,1,0]])
  assert.equal(cutMark(cutInk(row)),undefined);
assert.equal(cutMark([[[1,60]],[[7,61]],[[1,61]]]),undefined);
console.log('84 种有向切口、两侧保留、形状面积与剪去一个角的三种结果通过');
