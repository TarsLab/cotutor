/** 从两张纸的共用边、方框的四个长方形和小路面积核对拼图中要找的长度。 */
import assert from 'node:assert/strict';
import { joinShapesTool,joinShapesProblem,joinKeys } from '../src/schema/legacy-math/join-source.ts';
import { joinActions,type JoinTool } from '../src/schema/legacy-math/join.ts';
const cut:JoinTool={kind:'joinShapes',mode:'曲线分纸'};
const add:JoinTool={kind:'joinShapes',mode:'贴边拼合',rect:16,square:8};
const row:JoinTool={kind:'joinShapes',mode:'围外框',square:24};
const band:JoinTool={kind:'joinShapes',mode:'方形小路',area:16,width:1};
const digits={kind:'digits' as const,label:'长度'};
for(const t of [cut,add,row,band])assert.ok(joinShapesTool.safeParse(t).success);
assert.equal(joinActions(cut).length,3);
assert.equal(joinShapesProblem(cut,[{kind:'choice',label:'比较',choices:['一样长','第二块长']}],[['一样长']]),undefined);
assert.equal(joinShapesProblem(add,[digits,digits],[['2'],['20']]),undefined);
assert.ok(joinShapesProblem(add,[digits,digits],[['2'],['22']]));
assert.deepEqual(joinKeys(row),['6','12']);
assert.deepEqual(joinKeys(band),['4','4','3','9']);
for(let a=1;a<=60;a++)for(let w=1;w<=5;w++){
  const t={...band,width:w,area:(a+2*w)**2-a**2};
  assert.ok(joinShapesTool.safeParse(t).success);
  assert.deepEqual(joinKeys(t),[w*(a+w),a+w,a,a*a].map(String));
}
assert.ok(!joinShapesTool.safeParse({...band,width:2}).success);
assert.ok(!joinShapesTool.safeParse({...band,area:15}).success);
assert.ok(!joinShapesTool.safeParse({...row,square:10}).success);
assert.ok(!joinShapesTool.safeParse({...add,square:36}).success);
console.log('分纸、贴边、空心方框和环形小路通过');
