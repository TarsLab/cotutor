/**
 * 分类与整理的真书验收。用另一种列序填写衣服和水果卡片，开放表格逐项列出原图中的物品序号。
 * 混合题先操作再写数。转屏、交卷和从书页重进时，点涂与选择必须保留。
 */
import assert from 'node:assert/strict';

export const sortingWriting = {
  '1-2': ['4', '5', '3'],
  '2-2.1': ['6', '4', '3', '3'],
  '2-2.2': ['5', '4', '2', '2', '1'],
  '3-1': ['7', '7', '抱球', '没抱球', '1', '13'],
  '4-1.1': ['裤子', '上衣', '4', '5'],
  '4-1.2': ['有翅膀', '没翅膀', '5', '4'],
  '6-2.1': ['圆形', '三角形', '正方形', '6', '4', '5'],
  '7-1.1': ['4'],
  '7-1.3': ['3', '6', '6', '7', '8'],
  '8-1.1': ['4', '2', '3', '颜色', '蓝底', '黄底', '红圈', '个数', '5', '2', '2'],
  '8-1.2': ['减数', '一位数', '两位数', '道数', '7', '4'],
  '9-1.2': ['类别', '平面', '立体', '个数', '15', '13'],
};
const members = {
  '3-1': [[11], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14]],
  '4-1.1': [[2, 5, 7, 9], [1, 3, 4, 6, 8]],
  '4-1.2': [[2, 3, 4, 6, 7], [1, 5, 8, 9]],
  '8-1.1': [[1, 3, 6, 8, 9], [4, 5], [2, 7]],
  '8-1.2': [[1, 2, 3, 5, 6, 7, 9], [4, 8, 10, 11]],
  '9-1.2': [[2, 3, 4, 5, 8, 9, 10, 12, 13, 14, 18, 21, 23, 24, 28], [1, 6, 7, 11, 15, 16, 17, 19, 20, 22, 25, 26, 27]],
};
// 普通整页两表合交。--batch 先只交印好表头的一张，第二次按整卷格序留空已批位置。
export function firstTable(zone) {
  if (!process.argv.includes('--batch')) return 0;
  return zone === '3-1' ? 2 : zone === '8-1.1' ? 3 : 0;
}
export function sortingTable(zone) {
  const values = sortingWriting[zone], columns = members[zone];
  if (zone === '6-2.1') return [JSON.stringify({ written: values })];
  if (!columns) return;
  const n = firstTable(zone), written = values.map((v, i) => i < n ? '' : v);
  const table = JSON.stringify({ written, columns, valid: true });
  return n ? [values.slice(0, n).join('\n'), table] : [table];
}

async function closeDesk(pad) {
  await pad.locator('.bk-lesson-heading > span').tap();
  await pad.locator('.bk-blank-desk').waitFor({ state: 'hidden' });
}

async function leaves(pad) {
  await closeDesk(pad);
  const columns = pad.locator('.bk-sort-column');
  const counts = [6, 4, 3, 3];
  await columns.first().locator('[data-level="2"]').tap();
  for (const [i, n] of counts.entries()) await columns.nth(i).locator('[data-level="' + n + '"]').tap();
  return async () => {
    for (const [i, n] of counts.entries()) {
      const filled = columns.nth(i).locator('[data-level][aria-pressed=true]');
      assert.deepEqual(await filled.evaluateAll(els => els.map(e => +e.dataset.level)),
        Array.from({ length: n }, (_, j) => n - j), '第 ' + (i + 1) + ' 列要从下面涂起');
    }
  };
}

async function boxes(pad, ids, drag) {
  const pieces = pad.locator('.bk-sort-button'), bin = n => pad.locator('.bk-sort-pocket[data-option="' + n + '"]');
  const goal = [1, 2, 2, 3, 2, 0, 0, 1, 0, 1, 2, 3, 1, 1, 0, 2, 1, 3];
  assert.equal(ids.length, goal.length);
  assert.ok(await pieces.evaluateAll(els => els.every(el => getComputedStyle(el).touchAction === 'none')),
    '从纽扣起手不能让整页滚动接管拖动');
  const [a, b] = await Promise.all([pieces.first().boundingBox(), bin(0).boundingBox()]);
  const x = a.x + a.width / 2, y = a.y + a.height / 2;
  await drag(x, y, b.x + b.width / 2 - x, b.y + b.height / 2 - y);
  assert.equal(await pieces.first().getAttribute('data-to'), '0');
  await pieces.first().tap();
  assert.equal(await pieces.first().getAttribute('data-to'), null, '能从盒子拿回刚放的纽扣');
  for (const [i, n] of goal.entries()) {
    await pieces.nth(i).tap();
    await bin(n).tap();
  }
  return async () => {
    assert.deepEqual(await pieces.evaluateAll(els => els.map(el => Number(el.dataset.to))), goal);
    for (const n of [0, 1, 2, 3]) assert.equal(await bin(n).locator('svg').count(), goal.filter(v => v === n).length);
  };
}

function checks(selector, indices) {
  return async pad => {
    if (selector === '.bk-sort-vehicles') await closeDesk(pad);
    const options = pad.locator(selector + ' button');
    const selected = () => options.evaluateAll(els => els.flatMap((el, i) => el.ariaPressed === 'true' ? [i] : []));
    await options.nth(2).tap();
    await options.nth(2).tap();
    assert.deepEqual(await selected(), [], '全部取消可以重新圈选');
    for (const i of indices) await options.nth(i).tap();
    return async () => assert.deepEqual(await selected(), indices);
  };
}

export const sortingActions = {
  '2-2.1': leaves, '5-1': boxes,
  '6-1': checks('.bk-sort-pairs', [0, 1, 2, 3, 4, 6, 7]),
  '7-1.1': checks('.bk-sort-vehicles', [0, 1, 3, 6]),
};
