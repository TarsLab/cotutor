/**
 * 同组在平板上用同一个比例书写，收起后仍用各自印刷格里的坐标。
 * 细长横线、近方框和竖括号都应容得下新笔，也不能把以前写在两端的原笔截掉。
 */
import assert from 'node:assert/strict';
import { blankBox } from '../src/ui/stage/blank-box.ts';
import { CELL_UNIT } from '../src/schema/index.ts';

for (const [w, h] of [[90, 30], [37, 39], [41, 31], [42, 24], [38, 22]]) {
  const cell = [120, 145, 120 + w, 145 + h];
  const sw = Math.round(CELL_UNIT * w / Math.max(w, h)), sh = Math.round(CELL_UNIT * h / Math.max(w, h));
  for (const size of ['square', 'wide', 'long'] as const) {
    const empty = blankBox(cell, size, []);
    const [x, y, width, height] = empty.viewBox.split(' ').map(Number);
    assert.ok(x >= 0 && y >= 0 && x + width <= sw && y + height <= sh);
    assert.ok(Math.abs(2 * x + width - sw) <= 1 && Math.abs(2 * y + height - sh) <= 1);
    const ratio = size === 'long' ? 3.2 : size === 'square' ? 1 : 1.5;
    assert.ok(Math.abs(width - height * ratio) <= .5);
    assert.deepEqual(blankBox(cell, size, [[[x, y], [x + width, y + height]]]), empty);
    assert.equal(blankBox(cell, size, [[[0, 0], [sw, sh]]]).viewBox, '0 0 ' + sw + ' ' + sh);
  }
}
