/**
 * 校园小导游的原书验收。故意交换相对方向的次序，点错地点后换位、回退再走。
 * 自己校园里的四项观察走普通写字格，和整卷里的七个方向分别检查。
 */
import assert from 'node:assert/strict';
import { writeLine } from './_book-squares.mjs';

export const campusWriting = { '50-2': ['南', '西', '东', '北', '南', '西', '东'] };

function questions(values) {
  return async pad => {
    const rows = pad.locator('.bk-campus-question');
    assert.equal(await rows.count(), values.length);
    for (const [i, n] of values.entries()) {
      const options = rows.nth(i).locator('[data-option]');
      if (!i) await options.nth(n ? 0 : 1).tap();
      await options.nth(n).tap();
    }
    return async () => {
      const answers = rows.locator('[data-option][aria-pressed=true]');
      assert.deepEqual(await answers.evaluateAll(nodes => nodes.map(el => +el.dataset.option)), values);
    };
  };
}

function cards(sides, words, south = []) {
  return async pad => {
    const examples = pad.locator('.bk-campus-examples .bk-campus-card');
    for (const [i, side] of south.entries()) await examples.nth(i).locator('[data-side="' + side + '"]').tap();
    const card = pad.locator('.bk-campus-build');
    const edge = side => card.locator('[data-side="' + side + '"]');
    const options = card.locator('[data-option]');
    for (const [i, side] of sides.entries()) {
      await edge(side).tap();
      await options.nth(words[i]).tap();
    }
    return async () => {
      const marks = examples.locator('button[aria-pressed=true]');
      assert.deepEqual(await marks.evaluateAll(nodes => nodes.map(el => +el.dataset.side)), south);
      assert.deepEqual(await Promise.all(sides.map(side => edge(side).textContent())), words.map(n => '北东南西'[n]));
      assert.ok(await pad.locator('.bk-campus-card').evaluateAll(els => els.every(el =>
        Math.abs(el.clientWidth - el.clientHeight) <= 1)), '方向牌转屏后仍是正方形');
    };
  };
}

async function plan(pad) {
  const places = pad.locator('.bk-campus-places button');
  const grid = pad.locator('.bk-campus-boards .bk-campus-grid');
  const place = async (i, cell) => {
    await places.nth(i).tap();
    await grid.locator('[data-slot="' + cell + '"]').tap();
  };
  const positions = [7, 4, 1, 2, 5];
  await place(0, 4);
  await place(1, 7);
  await place(0, 7);
  assert.equal(await places.nth(1).getAttribute('data-to'), '4', '换位时保留被换走的地名');
  for (const i of [2, 3, 4]) await place(i, positions[i]);
  const routes = [[4, 1, 2], [4, 5]];
  for (const [i, cells] of routes.entries()) {
    const row = pad.locator('.bk-campus-route').nth(i);
    const step = n => row.locator('[data-slot="' + n + '"]').tap();
    await step(3);
    await row.locator('.bk-campus-back').tap();
    assert.equal(await row.locator('.bk-campus-arrows g').count(), 0);
    for (const n of cells) await step(n);
  }
  return async () => {
    const marks = pad.locator('[data-cell][data-to]');
    assert.deepEqual(await marks.evaluateAll(nodes => nodes.map(el => +el.dataset.to)), [...positions, ...routes.flat()]);
    assert.deepEqual(await pad.locator('.bk-campus-arrows').evaluateAll(nodes =>
      nodes.map(el => el.querySelectorAll('g').length)), [3, 2]);
  };
}

export const campusActions = {
  '49-1': questions([0, 1, 0]),
  '50-1': questions([1, 3, 0, 2, 0]),
  '50-3': cards([0, 1, 2, 3], [1, 2, 3, 0]),
  '51-1': cards([3, 0, 2], [2, 3, 1], [1, 0, 3, 2]),
  '51-2': cards([2, 3, 1], [2, 3, 1]),
  '52-1': plan,
  '53-2': questions([0, 1, 1, 0]),
  '54-1': questions([1, 0, 1, 1, 0, 1]),
};

export async function campusNotes({ page, stage, shot, tapBox }, q, plan) {
  const pad = stage.locator('.bk-pad-grid');
  const strokes = id => stage.locator('.bk-cells path[data-cell="' + plan.page + '.' + id + '"]');
  const paths = () => Promise.all(plan.notes.map(id => strokes(id).evaluateAll(els => els.map(el => el.getAttribute('d')))));
  assert.equal(plan.notes.length, 4);
  for (const [i, id] of plan.notes.entries()) {
    await tapBox(q.regions.find(r => r.id === id).box, false);
    await pad.waitFor();
    assert.equal(await stage.locator('.bk-lesson-paper').count(), 0, '校园观察保留在原书自由书写');
    await writeLine(page, pad, await pad.boundingBox(), ['山', '门', '树', '车'][i]);
    await stage.locator('.bk-pad-btns .pri').tap();
    await strokes(id).first().waitFor({ state: 'attached' });
    // 放好后可能自动挪到右边的空，再从原图点下一处。
    if (await pad.isVisible()) await stage.locator('.bk-pad-x').tap();
  }
  await shot('50-2-校园观察');
  const original = await paths();
  return async () => {
    await strokes(plan.notes.at(-1)).first().waitFor({ state: 'attached' });
    assert.deepEqual(await paths(), original, '重进后仍保留书上的四处自由笔迹');
  };
}
