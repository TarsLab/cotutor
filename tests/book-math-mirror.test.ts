/** 从顶点和折痕验证几何关系。形状相同、面积相等都不能替代实际重合。 */
import assert from 'node:assert/strict';
import type { Point } from '../src/schema/book-lesson-story.ts';
import { foldAt, foldPieces, type Mirror } from '../src/schema/legacy-math/mirror.ts';
import { mirrorProblem, mirrorTool, overlapsExactly } from '../src/schema/legacy-math/mirror-source.ts';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';

const rect:Point[]=[[-100,-60],[100,-60],[100,60],[-100,60]];
const square:Point[]=rect.map(([x,y])=>[x*.60,y]);
const axes=[0,90,135,45];
assert.deepEqual(axes.map(a=>overlapsExactly(rect,a)),[true,true,false,false]);
assert.ok(axes.every(a=>overlapsExactly(square,a)));
assert.equal(overlapsExactly([[-80,60],[100,60],[80,-60],[-100,-60]],0),false);
const close=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.0001;
assert.ok(close(foldAt([-100,60],0,1),[100,60]));
assert.ok(close(foldAt([2,4],135,1),[4,2]));
assert.ok(close(foldAt([2,4],45,1),[-4,-2]));
for (const a of axes) for (const p of rect) {
  assert.ok(close(foldAt(foldAt(p,a,1),a,1),p));
}
const area=(pts:Point[])=>Math.abs(pts.reduce((v,[x,y],i)=>{
  const [u,w]=pts[(i+1)%pts.length]; return v+x*w-y*u;
},0)/2);
for(const a of axes){
  const {fixed,lifted}=foldPieces(rect,a,1);
  assert.ok(Math.abs(area(fixed)+area(lifted)-area(rect))<.0001);
  assert.ok(area(foldPieces(rect,a,.5).lifted)<.0001);
}
const tool:Mirror={kind:'mirror',outline:rect,axes,paper:'axes'};
const blanks:MathBlank[]=[{kind:'choice',label:'对称轴',choices:['竖直','水平','左上到右下','右上到左下'],many:true}];
assert.equal(mirrorProblem(tool,blanks,[['竖直、水平']]),undefined);
assert.ok(mirrorProblem(tool,blanks,[['竖直、左上到右下']]));
assert.ok(!mirrorTool.safeParse({...tool,axes:[0,0]}).success);
assert.ok(!mirrorTool.safeParse({...tool,axes:[0],outline:[[10,5],[10,15],[20,25]]}).success);
const frames=mathDrawing({tool,lines:1,prompt:'试折',blanks}).frames;
assert.equal(frames.length,9);
assert.deepEqual(frames.slice(0,2).map(f=>f.action?.gesture),['swipe','drag']);
console.log('按顶点试折、半张纸的位置及多条折痕核对通过');
