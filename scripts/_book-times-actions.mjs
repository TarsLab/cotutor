/** 原书的连线、过河和圈点都用触屏操作，重进后只看原笔，不给识图替身送标准答案。 */
import assert from 'node:assert/strict';

async function houses(pad, ids, drag) {
  const ends = [0, 1, 1, 2, 2, 3, 3, 3];
  const source = pad.locator('.bk-sharing-source'), target = pad.locator('.bk-sharing-target');
  assert.equal(ids.length, ends.length);
  assert.equal(await pad.locator('.bk-sharing-source[data-to]').count(), 0);
  const [s, t] = await Promise.all([source.first().boundingBox(), target.first().boundingBox()]);
  const x = s.x + s.width / 2, y = s.y + s.height / 2;
  await drag(x, y, t.x + t.width / 2 - x, t.y + t.height / 2 - y);
  for (const [i, n] of ends.entries()) {
    if (!i) continue;
    await source.nth(i).tap();
    await target.nth(n).tap();
  }
  return async () => assert.deepEqual(await source.evaluateAll(ls => ls.map(b => Number(b.dataset.to))), ends);
}
async function river(pad) {
  const animal = pad.locator('.bk-river-animal'), stone = pad.locator('.bk-river-stone');
  const route = [[6, 1, 0], [7, 5, 2], [10, 3, 8], [11, 4, 9]];
  await animal.first().tap();
  await stone.nth(2).tap();
  await stone.nth(2).tap();
  for (const [i, steps] of route.entries()) {
    await animal.nth(i).tap();
    for (const n of steps) await stone.nth(n).tap();
  }
  return async () => assert.deepEqual(await stone.evaluateAll(ls => ls.map(b => Number(b.dataset.owner))),
    Array.from({length:12}, (_, i) => route.findIndex(row => row.includes(i))));
}
async function triples(pad) {
  const rows = pad.locator('.bk-triple-row');
  for (let i = 0; i < 5; i++) await rows.nth(i).locator('button').nth(3 * i + 2).tap();
  return async () => assert.deepEqual(await rows.evaluateAll(rs => rs.map(r => r.querySelectorAll('[aria-pressed=true]').length)), [3,6,9,12,15]);
}
export const timesActions = { '14-1.1': houses, '20-1.1': river, '20-1.2': triples };
