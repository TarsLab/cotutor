/** 真书整页探针共用的选择、连线与实地观察。转屏和重进都要保留选项和原书上的笔迹。 */
import assert from 'node:assert/strict';
import { writeLine } from './_book-squares.mjs';

export function rowChoices(selector, values) {
  return async pad => {
    const rows = pad.locator(selector);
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

// 除法从左向右配对，身体尺从上向下配对。重进时不能只检查编码，转屏后画线也要连上两端。
export const links = (destinations, direction = 'horizontal') => async (pad, ids, dragGrid) => {
  const vertical = direction === 'vertical';
  const prefix = vertical ? '.bk-body' : '.bk-sharing';
  assert.equal(ids.length, destinations.length);
  const sources = pad.locator(prefix + '-source');
  assert.equal(await sources.count(), ids.length);
  assert.equal(await pad.locator(prefix + '-source[data-to]').count(), 0, '独立答卷没有示范连线');
  const targets = pad.locator(prefix + '-target');
  const lines = pad.locator(prefix + '-matches > svg path');
  const eraser = pad.locator('.bk-paper-actions .bk-page-erase');
  // 从终点起笔，擦掉唯一一条线。用点按重连，允许孩子中途改主意。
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
    if (vertical) {
      const photo = await pad.locator(prefix + '-matches .bk-lesson-crop').boundingBox();
      const area = await pad.locator(prefix + '-matches').boundingBox();
      assert.ok(Math.abs(photo.width - area.width) < 1.5, '三张照片和上排连线端点共用同一宽度');
    }
    assert.equal(await lines.count(), ids.length);
    assert.ok(await lines.evaluateAll((paths, { prefix, vertical, ends }) => paths.every((path, i) => {
      const row = path.closest(prefix + '-matches');
      const a = row.querySelectorAll(prefix + '-source')[i].getBoundingClientRect();
      const b = row.querySelectorAll(prefix + '-target')[ends[i]].getBoundingClientRect();
      const start = path.getPointAtLength(0).matrixTransform(path.getScreenCTM());
      const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM());
      if (vertical) return Math.hypot(start.x - a.x - a.width / 2, start.y - a.bottom) < 1.5
        && Math.hypot(end.x - b.x - b.width / 2, end.y - b.top) < 1.5;
      return Math.hypot(start.x - a.right, start.y - a.y - a.height / 2) < 1.5
        && Math.hypot(end.x - b.left, end.y - b.y - b.height / 2) < 1.5;
    }), { prefix, vertical, ends: destinations }), '转屏和重进后，每条线的两端仍要落在选项上');
  };
};

export async function observeNotes({ page, stage, shot, tapBox }, q, plan, words) {
  const pad = stage.locator('.bk-pad-grid');
  const strokes = id => stage.locator('.bk-cells path[data-cell="' + plan.page + '.' + id + '"]');
  const paths = () => Promise.all(plan.notes.map(id => strokes(id).evaluateAll(els => els.map(el => el.getAttribute('d')))));
  assert.equal(plan.notes.length, words.length);
  for (const [i, id] of plan.notes.entries()) {
    await tapBox(q.regions.find(r => r.id === id).box, false);
    await pad.waitFor();
    assert.equal(await stage.locator('.bk-lesson-paper').count(), 0, '观察记录保留在原书自由书写');
    await writeLine(page, pad, await pad.boundingBox(), words[i]);
    await stage.locator('.bk-pad-btns .pri').tap();
    await strokes(id).first().waitFor({ state: 'attached' });
    // 放好后可能自动挪到右边的空，再从原图点下一处。
    if (await pad.isVisible()) await stage.locator('.bk-pad-x').tap();
  }
  await shot(q.id + '-观察记录');
  const original = await paths();
  return async () => {
    await strokes(plan.notes.at(-1)).first().waitFor({ state: 'attached' });
    assert.deepEqual(await paths(), original, '重进后仍保留书上的自由笔迹');
  };
}
