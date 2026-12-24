/** 真书整页探针共用的逐行选择与实地观察。转屏和重进都要保留选项和原书上的笔迹。 */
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
