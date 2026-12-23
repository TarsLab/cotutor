/**
 * 1～6 的表内除法，整页探针的模拟书写和操作。改用不同的分法、算式顺序和口诀，
 * 验证批改按题意核对。勾选和连线只走触屏，不给识图替身预留答案。
 */
import assert from 'node:assert/strict';

export const sharingWriting = {
  '31-2': ['4', '4'],
  '32-2': ['16', '4', '4'],
  '32-3': ['5', '2', '8', '4', '2'],
  '35-2': ['7', '9'],
  '35-3': ['4'],
  '35-4': ['5', '3'],
  '36-1': ['2', '3'],
  '36-2': ['24', '4'],
  '37-2': ['6', '2', '6', '4', '12', '3', '4', '2', '12', '6', '2'],
  '38-2': ['3', '3'],
  '40-1': ['15', '÷', '3', '5'],
  '40-2': ['6×5=30', '30÷6=5', '30÷5=6'],
  '40-3': ['10÷2=5', '18÷6=3'],
  '41-1': ['4', '3'],
  '41-2': ['2'],
  '47-1': ['12', '3', '5', '20', '4', '8', '1', '6', '6', '4', '30', '4'],
  '47-3': ['12÷2=6', '30÷5=6', '25÷5=5'],
  '47-4': ['÷', '÷', '÷', '−', '+', '×', '÷', '×', '÷'],
  '47-5': ['4', '18', '4', '4', '6', '5'],
  '48-1': ['30÷5=6', '6'],
  '48-2': ['4×5=20', '20', '10÷2=5', '5', '10−6=4', '4'],
  '48-4': ['5×6=30', '30÷5=6'],
};

const checks = choices => async (pad, ids) => {
  const options = pad.locator('.bk-sharing-check');
  const selected = () => options.evaluateAll(items => items.filter(el => el.getAttribute('aria-pressed') === 'true')
    .map(el => Number(el.dataset.option)));
  assert.equal(await options.count(), ids.length);
  assert.deepEqual(await selected(), [], '跟学示范不能勾选孩子的选项');
  const tap = i => pad.locator('.bk-sharing-check[data-option="' + i + '"]').tap();
  // 先多勾一项，再取消它。最后没勾的选项也是孩子的作答。
  const other = ids.findIndex((_, i) => !choices.includes(i));
  await tap(other);
  assert.deepEqual(await selected(), [other]);
  await tap(other);
  assert.deepEqual(await selected(), []);
  for (const i of choices) await tap(i);
  return async () => assert.deepEqual(await selected(), choices, '所选各项应保持不变');
};

const links = destinations => async (pad, ids, dragGrid) => {
  assert.equal(ids.length, destinations.length);
  const sources = pad.locator('.bk-sharing-source');
  assert.equal(await sources.count(), ids.length);
  assert.equal(await pad.locator('.bk-sharing-source[data-to]').count(), 0, '独立答卷没有示范连线');
  const targets = pad.locator('.bk-sharing-target');
  const lines = pad.locator('.bk-sharing-matches > svg path');
  const eraser = pad.locator('.bk-paper-actions .bk-page-erase');
  // 从右侧起笔，擦掉唯一一条线。用点按重连，允许孩子中途改主意。
  const from = await targets.first().boundingBox(), to = await sources.first().boundingBox();
  const x = from.x + from.width / 2, y = from.y + from.height / 2;
  await dragGrid(x, y, to.x + to.width / 2 - x, to.y + to.height / 2 - y);
  assert.equal(await lines.count(), 1);
  await eraser.tap();
  await sources.first().tap();
  assert.equal(await lines.count(), 0);
  assert.equal(await eraser.isVisible(), false);
  await targets.first().tap();
  await sources.first().tap();
  assert.equal(await sources.first().getAttribute('data-to'), '0');
  for (const [i, to] of destinations.entries()) {
    await sources.nth(i).tap();
    await targets.nth(to).tap();
  }
  return async () => {
    assert.deepEqual(await sources.evaluateAll(items => items.map(el => el.dataset.to)),
      destinations.map(String), '每一行应保留孩子选择的连线终点');
    assert.equal(await lines.count(), ids.length);
    assert.ok(await lines.evaluateAll((paths, ends) => paths.every((path, i) => {
      const row = path.closest('.bk-sharing-matches');
      const a = row.querySelectorAll('.bk-sharing-source')[i].getBoundingClientRect();
      const b = row.querySelectorAll('.bk-sharing-target')[ends[i]].getBoundingClientRect();
      const start = path.getPointAtLength(0).matrixTransform(path.getScreenCTM());
      const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM());
      return Math.hypot(start.x - a.right, start.y - a.y - a.height / 2) < 1.5
        && Math.hypot(end.x - b.left, end.y - b.y - b.height / 2) < 1.5;
    }), destinations), '转屏和重进后，每条线的两端仍要落在选项上');
  };
};

export const sharingActions = {
  '32-1': checks([0, 3]),
  '35-1': checks([1]),
  '47-2': links([2, 1]),
  '48-3': links([1, 2, 0]),
};
