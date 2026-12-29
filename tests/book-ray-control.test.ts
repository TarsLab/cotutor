/** 射线格转尺、触摸取点和视口的回归。尺内总是从内圈零刻度数，原笔按纸面方向保存。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { polar } from '../src/schema/legacy-math/angle.ts';
import { degrees, rayBase } from '../src/schema/legacy-math/protractor.ts';
import { rayBox, rayCenter, rayLength, rayTick } from '../src/ui/stage/legacy-math/controls/ray-layout.ts';

// 同一条 50° 起边，换侧后从另一端读刻度。顺时针画出的水平边恰好跨过 359°。
for (const [clockwise, position, absolute] of [[false, 50, 100], [true, 130, 0]] as const) {
  const base = rayBase(50, clockwise);
  const tick = rayTick(...polar([0, 0], 235, position));
  assert.equal(tick, degrees(absolute - base));
  assert.equal(degrees(base + tick!), absolute);
}

assert.equal(rayTick(220, 15), 0);
assert.equal(rayTick(-220, 15), 180);
assert.equal(rayTick(-220, 16), undefined);
assert.equal(rayTick(0, -49), undefined);
assert.equal(rayTick(0, -279), undefined);
assert.equal(rayTick(0, -278), 90);
for (let n = 0; n <= 180; n++) assert.equal(rayTick(...polar([0, 0], 235, n)), n);

assert.deepEqual(rayBox(0), [0, 0, 580, 315]);
for (let base = 0; base < 360; base++) {
  const [left, top, width, height] = rayBox(base);
  for (let n = 0; n <= 180; n++) {
    const [x, y] = polar(rayCenter, rayLength, base + n);
    assert.ok(x >= left + 3 && x <= left + width - 3 && y >= top + 3 && y <= top + height - 3,
      '转到 ' + base + '° 时，第 ' + n + ' 格的射线和端点描边都应落在交卷图内');
  }
}
