/**
 * 连续跟学按手指起点确定用途。已落在教具里的手势只看沿路线的进度，
 * 不因中途离开一行或从弧顶接上就失效。原生翻页另用整页探针验证。
 */
import assert from 'node:assert/strict';
import { guideMotion } from '../src/ui/stage/book-guide-gesture.ts';

const point = (x: number, y = 0) => ({ x, y });
for (const span of [36, 74, 148, 222]) {
  const motion = (x: number, y: number) => guideMotion(point(0), point(span), point(x, y), true);
  const jump = motion(0, 0);
  assert.deepEqual(jump(0, 0), { fraction: 0, accepted: false });
  assert.equal(jump(3, 0).accepted, false);
  assert.deepEqual(jump(-55, 0), { fraction: 0, accepted: false });
  assert.equal(jump(15, 140).accepted, false);
  assert.equal(jump(span / 2, -30).fraction, .5);
  assert.equal(jump(span / 2, 180).fraction, .5);
  assert.equal(jump(span / 2, 0).accepted, true);
  assert.deepEqual(jump(span * 2, 0), { fraction: 1, accepted: true });
  // 途中滑出本行再回到落点，起点到落点的总位移仍向前。
  const crest = motion(span / 2, -23);
  assert.equal(crest(span * .75, 116).fraction, .5);
  assert.deepEqual(crest(span, 0), { fraction: 1, accepted: true });
  assert.equal(motion(-40, 4)(-40 + span, 4).accepted, true);
  assert.equal(motion(span, 6)(span + 4, 6).accepted, false);
}
// 其余教具仍可从指尖附近向上拖动。行内滑动也可以反向配置。
const drag = guideMotion(point(70, 160), point(70, 40), point(86, 155), false);
assert.deepEqual(drag(87, 95), { fraction: .5, accepted: true });
assert.equal(drag(86, 200).accepted, false);
const back = guideMotion(point(100), point(0), point(60), true);
assert.deepEqual(back(30, 10), { fraction: .5, accepted: true });
assert.equal(back(75, 5).accepted, false);
