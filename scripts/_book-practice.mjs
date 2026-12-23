/**
 * 两页复习题从原书进入，用模拟笔迹写答卷。听写的问题和计算、连线和手写共用整卷。
 * 手动改连后只核对端点，不要求识图替身再读旧数字。
 */
import assert from 'node:assert/strict';
import { pageNumber } from '../src/schema/book-squares.ts';
import { handIn } from './_book-hand-in.mjs';
import { writeBlank } from './_book-squares.mjs';

const life = {
  index: 3, question: '妈妈带我去水果店买了4袋苹果，每袋都装着6个苹果，这4袋苹果一共有多少个苹果', written: '24',
  expression: '6×4', unit: '个', verdict: 'correct',
};
const values = {
  '95-1': ['27','28','42','64','3','4','6','53','25','15'],
  '95-2': ['分类','一位数','两位数','张数','9','11'],
  '96-1': ['24','3','×','8','24','4','24','÷','6','4','6','24','÷','4','6'],
  '96-2': ['3','4','6','32','35','16','9','8','5','8'],
};
export function practiceAnswers(zone) {
  const written = values[zone];
  if (zone === '95-2') return [JSON.stringify({
    written, left: [1,2,3,4,5,6,7,8,9], right: [10,11,12,13,14,15,16,17,18,19,20], valid: true,
  })];
  return [written.join('\n'), ...(zone === '95-1' ? [JSON.stringify({ rows: [life] })] : [])];
}

async function rotate(page, pad) {
  const original = page.viewportSize();
  const fields = pad.locator('.bk-page-field:has(path)');
  const before = await fields.count();
  for (const view of [{ width: 768, height: 1024 }, original]) {
    await page.setViewportSize(view);
    await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, view.width);
    await pad.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.ok(await pad.evaluate(el => {
      const desk = el.querySelector('.bk-blank-desk');
      const field = el.querySelector('.bk-blank-target[aria-pressed=true]');
      if (!desk || !field) return true;
      const box = field.getBoundingClientRect();
      return box.top >= el.querySelector('.bk-lesson-question').getBoundingClientRect().top - 1 &&
        box.bottom <= desk.getBoundingClientRect().top + 1;
    }), '转屏后完整保留当前格在白板上方');
    assert.ok(await pad.locator('.bk-lesson-question').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    assert.equal(await fields.count(), before, '转屏保留笔迹');
  }
}

async function match({ page, pad, shot, eraser, q, groups, open }) {
  const expression = i => pad.locator('[data-expression="' + i + '"]');
  const rhyme = i => pad.locator('[data-rhyme="' + i + '"]');
  const lines = pad.locator('.bk-match-facts > svg path');
  const mid = async el => {
    const box = await el.boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  // 最后一个数字仍在白板里时就可以点这行算式，收起白板不改变已选端点。
  await expression(9).tap();
  await pad.locator('.bk-blank-zoom').waitFor({ state: 'hidden' });
  assert.equal(await expression(9).getAttribute('data-selected'), 'true');
  await expression(9).tap();
  await page.mouse.move(...await mid(expression(0)));
  await page.mouse.down();
  await page.mouse.move(...await mid(rhyme(3)), { steps: 7 });
  await page.mouse.up();
  assert.equal(await lines.count(), 1);
  await eraser.tap();
  await expression(0).tap();
  assert.equal(await lines.count(), 0);
  assert.equal(await eraser.isVisible(), false, '末条连线已擦，收起的白板不能被擦写');
  // 先从口诀出发，连错第一条；再从算式出发，允许同一口诀连向三道算式。
  await rhyme(1).tap();
  await expression(0).tap();
  for (const [i, n] of [0,2,0,1,4,3,0,1,4].entries()) {
    await expression(i + 1).tap();
    await rhyme(n).tap();
  }
  assert.equal(await lines.count(), 10);
  await rotate(page, pad);
  await shot('96-2-配口诀');
  await pad.locator('.bk-page-close').tap();
  await open(groups[0]);
  assert.equal(await lines.count(), 10, '原笔和配对重进仍在');
  const result = await (await handIn(page, pad, q)).json();
  assert.equal(result.passed.length, 19, JSON.stringify(result));
  assert.equal(result.medal, false);
  await expression(0).tap();
  await rhyme(3).tap();
  assert.equal(await lines.count(), 10, '改连只覆盖这一条');
}

export async function practicePaper(args) {
  const { page, pad, shot, q, groups } = args;
  const zone = q.id, ids = groups.flat().map(id => pageNumber(zone) + '.' + id);
  const links = zone === '96-2';
  const fields = links ? ids.filter((_, i) => i % 2 === 0) : ids;
  if (zone !== '95-1') assert.equal(await pad.locator('.bk-blank-zoom').getAttribute('data-cell'), fields[0]);
  for (const [i, value] of values[zone].entries()) await writeBlank(page, pad, fields[i], value);
  if (zone === '95-1') {
    const question = pad.locator('.bk-lesson-oral');
    await question.fill(life.question);
    await question.press('Enter');
    assert.equal(await question.inputValue(), life.question);
    assert.equal(await pad.locator('.bk-oral-block span').textContent(), life.question + '？');
    assert.equal(await pad.locator('.bk-open-unit').textContent(), life.unit);
    await writeBlank(page, pad, ids.at(-1), life.written);
  }
  if (links) await match(args);
  else await rotate(page, pad);
  await shot(zone + '-整题');
  const response = await handIn(page, pad, q);
  assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), links ? [ids[1]] : ids);
  const result = await response.json();
  assert.equal(result.medal, true, zone + JSON.stringify(result));
  if (zone === '95-1') assert.equal(result.openAnswers[ids.at(-1)].unit, life.unit);
}
