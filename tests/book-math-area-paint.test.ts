/** 覆盖比随轮廓复核。擦边允许两种判断，整格与零头算式必须按这张图来，种植方案要覆盖全部格子。 */
import assert from 'node:assert/strict';
import {paintAreaInk,readPaintArea,coverage,paintWork,paintMismatch,paintedAreaMark,type AreaPaint} from '../src/schema/legacy-math/area-paint.ts';
import {areaPaintTool} from '../src/schema/legacy-math/area-paint-source.ts';
const t:AreaPaint={kind:'areaPaint',width:4,height:4,mode:'估算',unit:'平方米',outlines:[
  [[0,0],[3.5,0],[3.5,4],[0,4]],[[1,1],[2,1],[2,3],[1,3]]
]};
assert.ok(areaPaintTool.safeParse(t).success);
assert.equal(coverage(t)?.[5],0);
const {keys,cells}=paintWork(t)!;
assert.deepEqual(keys,['方格10,4','10','4','12']);
assert.deepEqual(paintMismatch(t,keys),[]);
assert.deepEqual(paintMismatch(t,[...keys.slice(0,3),'14']),[3]);
const extra=cells.slice();extra[5]=1;
assert.deepEqual(paintMismatch(t,[paintedAreaMark(t,paintAreaInk(extra))!,'11','4','13']),[0]);
const close={...t,outlines:[[[0,0],[2.9,0],[2.9,4],[0,4]]] as AreaPaint['outlines']};
for(const code of [1,2])assert.ok(paintedAreaMark(close,paintAreaInk([1,1,code,0,1,1,2,0,1,1,2,0,1,1,2,0]))?.startsWith('方格'));
const palm:AreaPaint={kind:'areaPaint',mode:'手掌',unit:'平方厘米',width:12,height:16};
const garden:AreaPaint={kind:'areaPaint',mode:'种植',unit:'平方米',width:6,height:9};
for(const tool of [garden,palm]){
  assert.ok(areaPaintTool.safeParse(tool).success);
  assert.deepEqual(paintMismatch(tool,paintWork(tool)!.keys),[]);
}
const v=Array.from({length:192},(_,i)=>i%2+1);
assert.deepEqual(readPaintArea(palm,paintAreaInk(v)),v);
assert.ok(!readPaintArea(t,[[[1,1],[1,1]]]));
assert.ok(!readPaintArea(t,[[[1,3]]]));
assert.ok(!readPaintArea(t,[[[17,1]]]));
const plan:number[]=Array.from({length:54},(_,i)=>i<6?1:i<18?2:3);
const first=paintedAreaMark(garden,paintAreaInk(plan))!;
assert.deepEqual(paintMismatch(garden,[first,'24','48','144']),[]);
assert.deepEqual(paintMismatch(garden,[first,'72','72','72']),[1,2,3]);
plan[0]=0;
assert.deepEqual(paintMismatch(garden,[paintedAreaMark(garden,paintAreaInk(plan))!,'20','48','144']),[0]);
