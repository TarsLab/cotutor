/** 原页动景读到续页时，检验文字、相邻画面和练习区的取景边界。只用纸面坐标，和显示器分辨率无关。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { upperPaper, upperReading } from '../src/ui/stage/upper-paper.ts';

const full = 1365, wide = 657;
const [bank, night] = upperPaper.gondola!;
const onWater = upperReading(bank, 820, 845, wide, full);
assert.ok(onWater < 820 && onWater + wide > 1230);
const boarding = upperReading(night, 108, 134, wide, full);
assert.ok(boarding < -300 && boarding + wide > 134);
assert.equal(upperReading(night, 390, 452, wide, full), 0, '散场后应看得见页底月影');
assert.equal(upperReading(night, 390, 452, 1480, full), -402, '竖屏能同时看见船和最后一行');

const [village] = upperPaper.oxbow!;
assert.deepEqual(village.keep, [518,776]);
assert.equal(village.avoid!(165, 1095), true);
assert.equal(village.avoid!(165, 1176), false);
assert.equal(village.avoid!(654, 382), true);
assert.equal(village.fold!(0, wide), 1);
assert.equal(village.fold!(0, full), 0);

for (const [kind,pages] of Object.entries(upperPaper)) {
  for (const page of pages!) {
    const start = page.top ?? 0, end = page.bottom ?? full;
    assert.ok(start < end, kind);
    if (page.keep) {
      const [a,b] = page.keep;
      assert.ok(a >= start && a < b && b <= end, kind);
    }
    for (const height of [382,wide,918,1450]) {
      for (let y=start; y<end-33; y+=41) {
        const top = upperReading(page,y,y+33,height,full);
        assert.ok(top <= y && y+33-top <= height, kind+' 横竖屏须保留当前句');
        const fold = page.fold?.(top,top+height) ?? 0;
        assert.ok(fold >= 0 && fold <= 1, kind);
      }
    }
  }
}
console.log('高年级原页动景同屏取景、跨页和保留练习通过');
