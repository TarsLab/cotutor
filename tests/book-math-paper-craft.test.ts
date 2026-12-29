/** 折角与折正方形的动作有方向。两把三角尺对齐后要保留真实比例。 */
import assert from 'node:assert/strict';
import { craftActions, paperOutline, rulers, pinches, tucked, type Craft } from '../src/schema/legacy-math/paper-craft.ts';
import { craftProblem } from '../src/schema/legacy-math/paper-craft-source.ts';
import { vertices,rectangleSize } from '../src/schema/legacy-math/polygon.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
const t:Craft={kind:'paperCraft',model:'折角'};
const f=[1,2,3,4].map(k=>({kind:'digits' as const,label:'折'+k+'次'}));
for(let k=0;k<=4;k++)assert.equal(vertices(paperOutline(k))?.length,k+4);
assert.equal(craftProblem(t,f,[['5'],['6'],['7'],['8']]),undefined);
assert.ok(craftProblem(t,f,[['5'],['6'],['7'],['6']]));
assert.equal(mathDrawing({tool:t,prompt:'折纸',blanks:f,lines:1}).frames.length,5);
for(const p of pinches){
  const q=tucked(p,1);
  assert.ok(p[0]===q[0]+70||p[0]===q[0]-70);
  assert.equal(Math.abs(p[1]-q[1]),70);
}
const side={kind:'choice' as const,label:'相邻两边',choices:['相等','不相等']};
for(const model of ['等腰尺','长短尺'] as const){
  const tool={...t,model};
  const {a,b}=rulers(tool,1);
  assert.deepEqual(a[0],b[0]);assert.deepEqual(a[2],b[2]);
  const [x,y]=rectangleSize([a[0],a[1],a[2],b[1]])!;
  assert.ok(Math.abs(x/y-(model==='等腰尺'?1:Math.sqrt(3)))<1e-8);
  assert.equal(craftProblem(tool,[f[0],side],[['4'],[model==='等腰尺'?'相等':'不相等']]),undefined);
}
assert.equal(craftActions({...t,model:'信封'}).length,4);
assert.equal(craftProblem({...t,model:'折方形'},[side],[['相等']]),undefined);
assert.ok(craftProblem({...t,model:'折方形'},[side],[['不相等']]));
console.log('折角数边、折出正方形和两组三角尺拼图验证通过');
