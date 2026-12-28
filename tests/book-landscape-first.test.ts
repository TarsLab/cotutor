/** 在《小池》的逐笔图层里正放和倒拖，蜻蜓足尖与荷叶必须在同一个距离接触。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { checkSceneLayers } from '../src/schema/scene-layer-data.ts';
import { waterfallDesign } from './_landscape.ts';

const art = { width: 718, height: 672,
  pool: .086, spring: .234, ripple: .312, shade: .451, tube: .587, tip: .703,
  hover: .773, feet: .871, rest: .946 } as const;
const plan = checkSceneLayers({ v: 1, renderer: 'budtip', size: [1350,1908], sheets: [],
  frame: [['alpha',['ease','@hover','@feet','distance']], ['alpha',['ease','@shade','@tip','distance']]],
}, { ...waterfallDesign, renderer: 'budtip', art });
const [touch, near] = plan.frame;
assert.ok(touch.kind === 'paint' && near.kind === 'paint');
for (const d of [art.tip, art.feet, art.tip]) {
  plan.distance.value = d;
  assert.equal(touch.coords[0](), d === art.feet ? 1 : 0);
  assert.equal(near.coords[0](), 1);
}
