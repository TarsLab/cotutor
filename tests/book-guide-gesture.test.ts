/**
 * 连续跟学按手指起点确定用途。已落在教具里的手势只看沿路线的进度，
 * 不因中途离开一行或从弧顶接上就失效。原生翻页另用整页探针验证。
 */
import assert from 'node:assert/strict';
import { guideMotion, landingDuration } from '../src/ui/stage/book-guide-gesture.ts';

// 只有声明了时长的点按逐帧落位。旧题、减少动态效果以及非法时长都直接落位。
for (const ms of [undefined, null, false, '540', -1, 0, 1.5, NaN, Infinity, 1001]) {
  assert.equal(landingDuration(true, ms, false), 0);
}
for (const ms of [540, 840, 1000]) {
  assert.equal(landingDuration(true, ms, false), ms);
  assert.equal(landingDuration(false, ms, false), 180);
  assert.equal(landingDuration(true, ms, true), 0);
  assert.equal(landingDuration(false, ms, true), 0);
}

const point = (x: number, y = 0) => ({ x, y });
for (const span of [36, 74, 148, 222]) {
  const motion = (x: number, y: number) => guideMotion(point(0), point(span), point(x, y));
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
// 向上拖动也可以从指尖附近起手。行内滑动也可以反向配置。
const drag = guideMotion(point(70, 160), point(70, 40), point(86, 160));
assert.deepEqual(drag(87, 100), { fraction: .5, accepted: true });
assert.equal(drag(86, 200).accepted, false);
const back = guideMotion(point(100), point(0), point(60));
assert.deepEqual(back(30, 10), { fraction: .5, accepted: true });
assert.equal(back(75, 5).accepted, false);

// 手机上从短箭头的中段接手，到终点可能只剩八九个像素。
const short = guideMotion(point(0), point(17), point(8.5));
assert.equal(short(8.5, 0).accepted, false);
assert.equal(short(3, 0).accepted, false);
assert.equal(short(14, 0).accepted, false);
assert.equal(short(17, 50).accepted, false);
assert.deepEqual(short(17, 0), { fraction: 1, accepted: true });
const north = guideMotion(point(40, 19), point(40), point(40, 9.5));
assert.equal(north(40, 1).accepted, true);
assert.equal(north(40, 19).accepted, false);
// 从短箭头开头起手、长箭头接近终点才起手，仍须有足够的位移。
assert.equal(guideMotion(point(0), point(17), point(0))(9, 0).accepted, false);
assert.equal(guideMotion(point(0), point(80), point(76))(85, 0).accepted, false);
