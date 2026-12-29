/** 拼板按外沿验收。覆盖、空洞和只碰角的反例能排除碰巧用了相同块数的拼法。 */
import assert from 'node:assert/strict';
import { mathDrawing,mathMark } from '../src/schema/legacy-math/model.ts';
import { kits,mat,mosaicSteps,tileInk,tileContour,tileMark,tileRead,tileShape,type Mosaic,type MosaicField,type Stamp } from '../src/schema/legacy-math/mosaic.ts';
import { mosaicProblem, mosaicTool } from '../src/schema/legacy-math/mosaic-source.ts';
const tools:Mosaic[]=[
  {kind:'mosaic',kit:'七巧板',sides:5},{kind:'mosaic',kit:'七巧板',sides:6},
  ...[0,1,2,3,4].map(pattern=>({kind:'mosaic' as const,kit:'小方块' as const,pattern})),
  {kind:'mosaic',kit:'拼两排'},{kind:'mosaic',kit:'补正方形'},{kind:'mosaic',kit:'铺长方形'},
];
for(const t of tools){
  const {kit}=t,ss=mosaicSteps(t), b:MosaicField={kind:'mosaicTiles',kit,label:'拼图'};
  const key=t.sides?t.sides+'条边':kit==='小方块'?'四连方':'铺满';
  assert.ok(mosaicTool.safeParse(t).success);
  assert.deepEqual(tileRead(kit,tileInk(ss)),ss);
  assert.equal(mosaicProblem(t,[b],[[key]]),undefined);
  assert.ok(mosaicProblem(t,[b],[['随便摆']]));
  assert.equal(mathMark(b,tileInk(ss.slice().reverse())),key);
  assert.equal(tileMark(b,tileInk(ss.slice(1))),undefined);
  assert.equal(tileRead(kit,tileInk([...ss,ss[0]])),undefined);
  assert.equal(tileRead(kit,tileInk([[0,0,10,2]])),undefined);
  const drawing=mathDrawing({tool:t,lines:1,blanks:[b],prompt:'试拼'});
  assert.equal(drawing.frames.length,ss.length+2);
  if(kit==='七巧板'){
    assert.equal(tileContour(kit,ss).area,16);
    assert.equal(tileRead(kit,tileInk([ss[0],ss[0]])),undefined);
    const shifted:Stamp[]=ss.map(([p,r,x,y])=>[p,r,x-1,y-1]);
    assert.equal(tileMark(b,tileInk(shifted)),key);
    const quarters=[4,4,2,1,1,2,2];
    for(let i=0;i<7;i++)for(let d=0;d<8;d++)assert.equal(tileContour(kit,[[i,d,1,1]]).area,quarters[i]);
  }
}
const row:MosaicField={kind:'mosaicTiles',kit:'铺长方形',label:'铺满'};
assert.equal(tileMark(row,tileInk([0,1,2,3,4].map(x=>[0,1,x,0]))),'铺满');
assert.equal(tileMark(row,tileInk([0,1,2,3,3].map(x=>[0,1,x,0]))),'有重叠');
assert.equal(tileContour('小方块',[[0,0,0,0],[0,0,1,1]]).issue,'只在角上相接');
assert.equal(tileContour('小方块',[[0,0,0,0],[0,0,2,0]]).issue,'还有空洞或分成几块');
assert.equal(tileContour('小方块',Array.from({length:9},(_,i)=>i).filter(i=>i!==4).map(i=>[0,0,i%3,Math.floor(i/3)])).issue,'还有空洞或分成几块');
assert.equal(tileContour('七巧板',[[0,0,0,0],[1,0,0,1]]).issue,'有重叠');
for(const kit of kits)assert.ok(mat(kit).count>0);
assert.equal(tileShape('拼两排',[3,3,0,0]).length,4);
assert.ok(!mosaicTool.safeParse({kind:'mosaic',kit:'七巧板'}).success);
console.log('七巧板五边形和六边形、五种四连方和多解拼图核对通过');
