/**
 * 同组在平板上用同一个比例书写，收起后仍用各自印刷格里的坐标。
 * 细长横线、近方框和竖括号都应容得下新笔，也不能把以前写在两端的原笔截掉。
 */
import assert from 'node:assert/strict';
import { blankBox, blankPoint } from '../src/ui/stage/blank-box.ts';
import { CELL_UNIT } from '../src/schema/index.ts';

for (const [w, h] of [[90, 30], [37, 39], [41, 31], [42, 24], [38, 22]]) {
  const cell = [120, 145, 120 + w, 145 + h];
  const sw = Math.round(CELL_UNIT * w / Math.max(w, h)), sh = Math.round(CELL_UNIT * h / Math.max(w, h));
  for (const size of ['square', 'wide', 'long'] as const) {
    const empty = blankBox(cell, size, []);
    const [x, y, width, height] = empty.viewBox.split(' ').map(Number);
    const rect = { left: 433.92, top: 424.53, height: 244.75, width: 244.75 * empty.ratio };
    const k = Math.min(rect.width / width, rect.height / height);
    for (const [u, v] of [[0, 0], [.17, .73], [.9, .2], [1, 1], [-4, 7]]) {
      const pt = blankPoint(empty.frame, rect, rect.left + rect.width / 2 + (u - .5) * width * k,
        rect.top + rect.height / 2 + (v - .5) * height * k)!;
      assert.ok(Math.abs(pt.x - x - Math.max(0, Math.min(1, u)) * width) <= .501);
      assert.ok(Math.abs(pt.y - y - Math.max(0, Math.min(1, v)) * height) <= .501);
    }
    assert.ok(x >= 0 && y >= 0 && x + width <= sw && y + height <= sh);
    assert.ok(Math.abs(2 * x + width - sw) <= 1 && Math.abs(2 * y + height - sh) <= 1);
    const ratio = size === 'long' ? 3.2 : size === 'square' ? 1 : 1.5;
    assert.ok(Math.abs(width - height * ratio) <= .5);
    assert.deepEqual(blankBox(cell, size, [[[x, y], [x + width, y + height]]]), empty);
    assert.equal(blankBox(cell, size, [[[0, 0], [sw, sh]]]).viewBox, '0 0 ' + sw + ' ' + sh);
  }
}

// 旧笔迹迫使整格取景时，宽手写格左右留白，落笔仍限制在原格内。
const rect = { left: 10, top: 30, width: 300, height: 200 };
assert.deepEqual(blankPoint([0, 0, 100, 100], rect, 110, 80), { x: 25, y: 25, sx: 2, sy: 2 });
assert.equal(blankPoint([0, 0, 100, 100], rect, 18, 80)?.x, 0);
assert.equal(blankPoint([0, 0, 100, 100], rect, 18, 80, true)?.x, -21, '橡皮移到框外时不擦边缘');
assert.equal(blankPoint([0, 0, 100, 100], { ...rect, height: 0 }, 30, 58), undefined);
