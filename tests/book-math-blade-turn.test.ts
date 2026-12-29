/** 确认旋转方向、离中心距离、分段画线和涂色都来自同一幅图，第三次旋转使用图②。 */
import assert from 'node:assert/strict';
import type {MathPart} from '../src/schema/legacy-math/model.ts';
import {bladeCells,bladeDemo,bladeInkMark,bladeKey,bladeSample,bladeStages,blades} from '../src/schema/legacy-math/blade-turn.ts';
import {bladeTurnProblem} from '../src/schema/legacy-math/blade-turn-source.ts';
assert.deepEqual(blades.slice(1).map(x=>x[0]),[
  [[6,6],[4,6],[1,6],[1,7],[4,7],[4,6]],
  [[6,6],[8,6],[11,6],[11,5],[8,5],[8,6]],
  [[6,6],[6,8],[6,11],[7,11],[7,8],[6,8]],
]);
const parts:MathPart[]=bladeStages.map(stage=>({
  tool:{kind:'bladeTurn',stage},blanks:[{kind:'bladeInk',stage,label:'轮廓'}],lines:2,prompt:'按图操作'
}));
for(const [i,stage] of bladeStages.entries()){
  const sample=bladeSample(stage),mark=bladeKey(stage),t={kind:'bladeTurn' as const,stage};
  assert.equal(bladeInkMark({stage},sample),mark);
  assert.equal(bladeInkMark({stage},sample.slice().reverse()),mark);
  assert.notEqual(bladeInkMark({stage},sample.slice(1)),mark);
  assert.equal(bladeTurnProblem(t,parts[i].blanks,bladeDemo(stage),[[mark]],parts,i),undefined);
  assert.ok(bladeTurnProblem(t,parts[i].blanks,bladeDemo(stage),[[mark]],parts.slice(1),i-1));
}
const a=bladeSample('②');
assert.equal(bladeInkMark({stage:'②'},[...a.slice(2),[[6,6],[1,6]]]),bladeKey('②'));
assert.notEqual(bladeInkMark({stage:'②'},bladeSample('③')),bladeKey('②'));
assert.notEqual(bladeInkMark({stage:'④'},a),bladeKey('④'));
const c=bladeSample('涂色'),d={stage:'涂色' as const};
assert.equal(new Set(bladeCells.flat().map(String)).size,12);
assert.equal(c.length,12);
assert.notEqual(bladeInkMark(d,[...c.slice(1),[[11,11]]]),bladeKey('涂色'));
assert.equal(bladeInkMark(d,[...c,c[0]]),undefined);
assert.equal(bladeInkMark(d,[[[12,5]]]),undefined);
