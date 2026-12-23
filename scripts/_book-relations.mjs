/**
 * 数量关系与自评的真书验收。整页逐问走手势和配音，选行自评讲完即停。
 * 手写算式、听写问题走同一张交卷图。识图替身故意用与示范不同的合法解法。
 */
import assert from 'node:assert/strict';
import { walkZones } from '../src/schema/zones.ts';
import { relationPlan } from '../src/schema/book-activity.ts';
import { pageGroups, pageZones, pencilY } from '../src/schema/book-squares.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { lessonFrames } from '../src/schema/book-lesson-steps.ts';
import { handIn, played } from './_book-hand-in.mjs';
import { checkGuideActions, checkGuideEnding, closeGuide, touchCue, writeBlank } from './_book-squares.mjs';

const fixed = {
  '43-1': ['15', '3', '15÷3=5', '5', '15', '5', '15÷5=3', '3'],
  '44-2': ['4', '5', '5'],
  '44-3': ['6', '12', '2', '19', '20', '6', '19', '3', '5', '22', '5', '24'],
  '44-5': ['1', '2', '1', '3', '1', '6', '7÷7=1', '7÷1=7', '8÷8=1', '8÷1=8'],
  '45-1': ['4', '5', '20', '20', '4', '5', '20', '5', '4'],
  '45-2': ['15÷3=5', '5', '15÷5=3', '3'],
  '45-3': ['12', '÷', '3', '4', '元'],
  '45-4': ['6×5=30', '30', '24÷4=6', '6'],
  '99-1': ['20', '12', '16', '1'],
  '99-3': ['5×8=40', '40', '9×5=45', '45', '45'],
};
const row = (index, question, expression, written = '', unit = '元') =>
  ({ index, question, written, expression, unit, verdict: 'correct' });
const open = {
  '45-4': [row(2, '18元可以买几顶帽子', '18÷6', '3', '顶')],
  '99-2': [row(0, '一个小蛋糕多少钱', '24÷3'), row(1, '买九个这样的小蛋糕要多少钱', '8×9')],
  '99-3': [row(3, '买4个羽毛球多少钱', '3×4', '12')],
};
export function relationAnswers(mathPage) {
  return pageZones(mathPage + 5).flatMap(zone => {
    const rows = open[zone];
    const values = fixed[zone] ?? [];
    assert.equal(values.length + (rows ?? []).reduce((n, r) => n + (r.written ? 2 : 1), 0),
      pageGroups(zone).flat().length, zone + ' 每个格都要亲笔写或听写');
    return [...(values.length ? [values.join('\n')] : []), ...(rows ? [JSON.stringify({ rows })] : [])];
  });
}

async function answer(page, pad, q, ids, shot) {
  const zone = q.id, oral = pad.locator('.bk-lesson-oral');
  const values = fixed[zone] ?? [], rows = open[zone] ?? [];
  await pad.waitFor();
  assert.equal(await pad.getAttribute('data-zone'), zone);
  assert.equal(await pad.locator('.bk-page-field > path, .bk-touch-cue').count(), 0);
  for (const [i, value] of values.entries()) await writeBlank(page, pad, ids[i], value);
  assert.equal(await oral.count(), rows.length);
  for (const [i, r] of rows.entries()) {
    await oral.nth(i).fill(r.question);
    await oral.nth(i).press('Enter');
    if (r.written) await writeBlank(page, pad, ids.at(-1), r.written);
  }
  const paths = () => pad.locator('.bk-page-field path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  const original = await paths();
  for (const view of [{ width: 768, height: 1024 }, page.viewportSize()]) {
    await page.setViewportSize(view);
    await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, view.width);
    await pad.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.ok(await pad.locator('.bk-lesson-question').evaluate(el => el.scrollWidth <= el.clientWidth + 1), zone + ' 题面横向越界');
    assert.deepEqual(await paths(), original, '转屏保留原笔');
    assert.deepEqual(await oral.evaluateAll(inputs => inputs.map(input => input.value)), rows.map(r => r.question), '转屏保留各自的问题');
    await shot(zone + '-交卷前-' + view.width);
  }
  const response = await handIn(page, pad, q);
  assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), ids);
  const result = await response.json();
  assert.equal(result.medal, true, zone + JSON.stringify(result));
  if (rows[0]?.written) assert.equal(result.openAnswers[ids.at(-1)].unit, rows[0].unit);
}

export async function probeRelations({ page, stage, shot, engine, tile, mathPage, sheet, tapBox, dragGrid, failures }) {
  const batch = process.argv.includes('--batch'), zones = pageZones(sheet.page), qs = new Map();
  walkZones(sheet.zones, q => { if (q.explanation) qs.set(q.id, q); });
  assert.deepEqual(zones, [...qs.keys()], '整页每题都要验');
  const guide = stage.locator('.bk-lesson-guide'), pad = stage.locator('.bk-lesson-paper');
  const number = zone => stage.locator('.bk-page-number[data-zone="' + zone + '"]');
  const medal = zone => stage.locator('.bk-square-medal[data-earned=true][data-zone="' + zone + '"]');
  const pencil = zone => stage.locator('.bk-page-pencil[data-zone="' + zone + '"]');
  const board = stage.locator('.bk-board');
  const tap = async button => {
    await button.waitFor({ state: 'attached' });
    // 最后一页有滚动下限，向上滚到头时老师签仍可能盖住目标，试着把它放回下半屏。
    for (const fraction of [.3, .7]) {
      const box = await button.boundingBox();
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: box.y + box.height / 2 - page.viewportSize().height * fraction });
      if (await button.evaluate(el => {
        const r = el.getBoundingClientRect(), offset = window.frameElement.getBoundingClientRect();
        return parent.document.elementFromPoint(offset.x + r.x + r.width / 2, offset.y + r.y + r.height / 2) === window.frameElement;
      })) break;
    }
    await button.tap();
  };
  const follow = async (zone, button, start = 0, single = false) => {
    const past = [];
    let before = await played(board);
    await tap(button);
    for (;;) {
      console.log(engine, zone, '跟着学', start);
      const frames = lessonFrames(zone, start);
      const at = '.bk-lesson-guide[data-zone="' + zone + '"][data-start="' + start + '"]';
      await stage.locator(at + '[data-paused=false]').waitFor();
      await checkGuideActions(guide);
      assert.deepEqual(await guide.locator('.bk-roll-past').evaluateAll(els => els.map(el => +el.dataset.start)), past);
      for (const frame of frames.filter(f => f.action)) {
        const action = stage.locator(at + '[data-step="' + frame.step + '"] .bk-page-action');
        await action.waitFor({ timeout: 22000 });
        const { from, to } = await touchCue(action);
        if (to) await dragGrid(from.x, from.y, to.x - from.x, to.y - from.y);
        else await page.touchscreen.tap(from.x, from.y);
      }
      await stage.locator(at + '[data-demo=ready]').waitFor({ timeout: 30000 });
      const next = nextGuideStart(zone, start);
      if (single) assert.equal(next, undefined, '自评只听自己点的那一行');
      await checkGuideEnding(page, guide, next === undefined);
      assert.deepEqual(await guide.locator('.bk-roll-current .bk-lesson-answer > span').allTextContents(), frames.at(-1).demo);
      const speeches = frames.reduce((n, f) => n + Number(!!f.speech) + (f.counts?.length ?? 0), 0);
      assert.ok(await played(board) - before >= speeches, zone + ' 每次操作的数数和讲解都要播完');
      assert.equal(await medal(zone).count(), 0);
      await shot(zone + '-示范-' + start);
      if (next === undefined) break;
      assert.ok(next > start);
      past.push(start);
      before = await played(board);
      start = next;
    }
    await closeGuide(page, guide, pad);
  };
  for (const zone of zones) await number(zone).waitFor({ state: 'attached' });
  await shot(mathPage + '-打开');
  for (const zone of zones) {
    const plan = relationPlan(zone), q = qs.get(zone), groups = pageGroups(zone);
    if (plan?.model.kind === 'reflection') {
      const rows = stage.locator('.bk-reflection-row');
      assert.equal(await rows.count(), plan.starts.length - 1);
      await follow(zone, number(zone), 0, true);
      for (const [i, start] of plan.starts.slice(1).entries()) {
        const row = stage.locator('.bk-reflection-row[data-row="' + i + '"]');
        await follow(zone, row, start, true);
      }
    } else if (!batch || !groups.length) await follow(zone, number(zone));
    if (!groups.length) {
      assert.equal(await pencil(zone).count(), 0);
      continue;
    }
    if (pencilY(zone) !== undefined) await tap(pencil(zone));
    else await tapBox(q.regions.find(r => r.id === groups[0][0]).box, false);
    await answer(page, pad, q, groups.flat().map(id => sheet.page + '.' + id), shot);
    await pad.locator('.bk-page-close').tap();
    await medal(zone).waitFor({ state: 'attached' });
  }
  await page.locator('#st-x').tap();
  await page.locator('#stage.on').waitFor({ state: 'hidden' });
  await page.locator(tile).tap();
  for (const zone of zones) {
    await number(zone).waitFor({ state: 'attached' });
    if (pageGroups(zone).length) await medal(zone).waitFor({ state: 'attached' });
    else assert.equal(await medal(zone).count(), 0, '只跟学的题不颁章');
  }
  assert.deepEqual(failures, []);
  console.log(engine, mathPage, '跟学、答卷与重进通过');
}
