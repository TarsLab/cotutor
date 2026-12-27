/** 原页动景读到续页时，检验文字、相邻画面和练习区的取景边界。只用纸面坐标，和显示器分辨率无关。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { upperPaper, upperReading, upperSpread } from '../src/ui/stage/upper-paper.ts';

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
// 七页的《鲁滨逊漂流记》不同时建七套画布。顺读、倒翻、跳到文末和缩小都要留住视口。
for (const count of [4,5,6,7]) {
  for (let from=0; from<count; from++) for (let to=from; to<count; to++) {
    const visible = Array.from({length:to+1-from},(_,i)=>from+i);
    for (const backwards of [false,true]) {
      const kept = upperSpread(count,visible,backwards);
      assert.ok(visible.every(i=>kept.has(i)));
      assert.ok(kept.size<=Math.max(visible.length,3));
      assert.ok([...kept].every(i=>i>=0 && i<count && i>=from-1 && i<=to+1));
      if (visible.length < 3) {
        const next = backwards ? from-1 : to+1;
        if (next>=0 && next<count) assert.ok(kept.has(next));
      }
    }
  }
}
assert.deepEqual([...upperSpread(7,[],true)],[]);
assert.deepEqual([...upperSpread(7,[0],false)],[0,1]);
assert.deepEqual([...upperSpread(7,[3],false)],[3,4,2]);
assert.deepEqual([...upperSpread(7,[3,4],true)],[3,4,2]);
assert.deepEqual([...upperSpread(7,[5,6],false)],[5,6,4]);
console.log('高年级原页动景同屏取景、跨页和保留练习通过');
