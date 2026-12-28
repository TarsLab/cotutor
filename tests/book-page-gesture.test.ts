/**
 * 第 76 页的点阵、琴键和双向数轴按原图比例验起手范围。
 * 孩子从指引中途跟上也应能完成，停在原处、反向滑动和老师示范时都不推进。
 */
import { PAGE_STARTS, guides } from './_book-current.ts';
import assert from 'node:assert/strict';
import { pageGuide } from '../src/schema/book-page-steps.ts';
import { guideMotion } from '../src/ui/stage/book-guide-gesture.ts';
import { pageGesture } from '../src/ui/stage/book-page-gesture.ts';

for (const zone of ['76-1.1', '76-1.2', '76-1.4', '76-1.5']) {
  for (const start of PAGE_STARTS[zone]) {
    const plan = pageGuide(zone, start, guides[zone])!;
    for (const frame of plan.frames) {
      const target = pageGesture(plan, frame);
      if (!('direction' in frame)) {
        assert.equal(target, undefined);
        continue;
      }
      assert.ok(target);
      const { action: { from: [x, y], to: [end], rise = 0, gesture }, area } = target;
      assert.equal(gesture, plan.kind === 'group' ? 'drag' : 'swipe');
      assert.equal(end > x, frame.direction === 'right');
      assert.ok(area.left < Math.min(x, end) && area.right > Math.max(x, end));
      assert.ok(area.top < y - rise && area.bottom > y);
      if (plan.kind === 'group') assert.equal(area.right - area.left, 2 * 54, '只接管末列和它要拖到的位置');
      if (plan.kind === 'keys') {
        // 白键只接下排，黑键只接上排，数七组时同时接两排。
        assert.equal(area.top > 0, frame.step === 0);
        assert.equal(area.right, frame.step === 2 ? 686 : 476);
        assert.equal(area.bottom, [210, 210 * .64, 122][frame.step]);
      }
      if (plan.kind === 'jump') assert.ok(rise > 0);
      const mid = { x: (x + end) / 2, y: y - rise };
      const read = guideMotion({ x, y }, { x: end, y }, mid);
      assert.equal(read(mid.x, mid.y).accepted, false);
      assert.equal(read(x, y).accepted, false);
      assert.equal(read(end, y).accepted, true);
      if (rise) {
        const late = { x: x + .75 * (end - x), y: y - .75 * rise };
        assert.ok(guideMotion({ x, y }, { x: end, y }, late)(end, y).accepted, '从下落的弧线接到刻度');
      }
    }
  }
}
