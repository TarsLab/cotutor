/**
 * 分类整理、表内乘除法、校园导游、长度、身体尺、数量关系和自评共用的真书验收。按讲稿逐一核对入口、操作和配音。
 * 从原格或页边铅笔交整卷，再回到首页重进。只跟学的题不能出现答卷或勋章。
 */
import assert from 'node:assert/strict';
import { walkZones } from '../src/schema/zones.ts';
import { bookPlan } from '../src/schema/book-activity.ts';
import { isSortingMark, operationPaper } from '../src/schema/book-operations.ts';
import { pageGroups, pageZones, pencilY } from '../src/schema/book-squares.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { handIn, played } from './_book-hand-in.mjs';
import { checkGuideActions, checkGuideEnding, closeGuide, touchCue, writeBlank } from './_book-squares.mjs';
import { oralRows as relationOralRows, relationWriting } from './_book-relations.mjs';
import { sharingWriting, sharingActions } from './_book-sharing-lesson.mjs';
import { drawCircles, timesOralRows, timesWriting } from './_book-times-lesson.mjs';
import { timesActions } from './_book-times-actions.mjs';
import { firstTable, sortingWriting, sortingTable, sortingActions } from './_book-sorting.mjs';
import { campusWriting, campusActions } from './_book-campus.mjs';
import { distanceWriting, distanceActions, distanceNotes } from './_book-distance.mjs';
import { observeNotes } from './_book-lesson-checks.mjs';

const notes = { '50-2': ['山', '门', '树', '车'], ...distanceNotes };

const fixed = { ...relationWriting, ...sharingWriting, ...timesWriting, ...sortingWriting, ...campusWriting, ...distanceWriting };
const oralRows = { ...relationOralRows, ...timesOralRows };
const actions = { ...sharingActions, ...timesActions, ...sortingActions, ...campusActions, ...distanceActions };
const writtenIds = (zone, ids) => ids.filter(id => !isSortingMark(zone, id));

export function paperAnswers(mathPage) {
  return pageZones(mathPage + 5).flatMap(zone => {
    if (operationPaper(zone)) return [];
    const rows = oralRows[zone];
    const values = fixed[zone] ?? [];
    assert.equal(values.length + (rows ?? []).reduce((n, r) => n + (r.written ? 2 : 1), 0),
      writtenIds(zone, pageGroups(zone).flat()).length, zone + ' 每个格都要亲笔写或听写');
    return sortingTable(zone) ?? [...(values.length ? [values.join('\n')] : []), ...(rows ? [JSON.stringify({ rows })] : [])];
  });
}

async function rotate(page, root, check, phone = false) {
  const small = phone ? [{ width: 390, height: 844 }, { width: 844, height: 390 }] : [];
  for (const view of [{ width: 768, height: 1024 }, ...small, page.viewportSize()]) {
    await page.setViewportSize(view);
    await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, view.width);
    await root.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await check(view.width);
  }
}

async function answer(page, pad, q, ids, shot, dragGrid) {
  const zone = q.id, oral = pad.locator('.bk-lesson-oral');
  const values = fixed[zone] ?? [], rows = oralRows[zone] ?? [];
  assert.equal(await pad.locator('.bk-page-field > path, .bk-touch-cue').count(), 0);
  const check = zone === '13-2.2' ? await drawCircles(page, pad) : await actions[zone]?.(pad, ids, dragGrid);
  const fields = writtenIds(zone, ids), n = firstTable(zone);
  for (const [i, value] of values.entries()) {
    await writeBlank(page, pad, fields[i], value);
    if (i + 1 === n) {
      const part = await handIn(page, pad, q), grade = await part.json();
      assert.deepEqual(grade.passed, fields.slice(0, n), '先交有印刷表头的表，只批已经写下的数');
      assert.equal(grade.medal, false);
    }
  }
  assert.equal(await oral.count(), rows.length);
  for (const [i, r] of rows.entries()) {
    await oral.nth(i).fill(r.question);
    await oral.nth(i).press('Enter');
    if (r.written) await writeBlank(page, pad, ids.at(-1), r.written);
  }
  const paths = () => pad.locator('.bk-page-field path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  const original = await paths();
  await rotate(page, pad, async width => {
    assert.ok(await pad.locator('.bk-lesson-question').evaluate(el => el.scrollWidth <= el.clientWidth + 1), zone + ' 题面横向越界');
    const distorted = await pad.locator('.bk-lesson-picture .bk-lesson-crop').evaluateAll(canvases =>
      canvases.filter(canvas => {
        const { width, height } = canvas.getBoundingClientRect();
        return !width || !height || !canvas.width || !canvas.height ||
          Math.abs(height - width * canvas.height / canvas.width) > 2;
      }).map(canvas => canvas.getAttribute('aria-label')));
    assert.deepEqual(distorted, [], zone + ' 转屏保留原图比例');
    if (zone === '23-1.4') {
      const [left, right] = await pad.locator('.bk-lesson-picture').evaluateAll(pictures =>
        pictures.map(el => el.getBoundingClientRect().width));
      assert.ok(Math.abs(left / 5 - right / 6) < 1, '比较方格个数时左右两图的每格大小应相同');
    }
    assert.deepEqual(await paths(), original, '转屏保留原笔');
    assert.deepEqual(await oral.evaluateAll(inputs => inputs.map(input => input.value)), rows.map(r => r.question), '转屏保留各自的问题');
    await check?.();
    await shot(zone + '-交卷前-' + width);
  }, zone === '70-2');
  const response = await handIn(page, pad, q);
  assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), ids.slice(n));
  const result = await response.json();
  assert.equal(result.medal, true, zone + JSON.stringify(result));
  if (rows[0]?.written) assert.equal(result.openAnswers[ids.at(-1)].unit, rows[0].unit);
  return check;
}

export async function probeLessonPage({ page, stage, shot, engine, tile, mathPage, sheet, tapBox, dragGrid, failures }) {
  const batch = process.argv.includes('--batch'), zones = pageZones(sheet.page), qs = new Map();
  walkZones(sheet.zones, q => { if (q.explanation) qs.set(q.id, q); });
  assert.deepEqual(zones, [...qs.keys()], '整页每题都要验');
  const guide = stage.locator('.bk-lesson-guide'), pad = stage.locator('.bk-lesson-paper');
  const number = zone => stage.locator('.bk-page-number[data-zone="' + zone + '"]');
  const medal = zone => stage.locator('.bk-square-medal[data-earned=true][data-zone="' + zone + '"]');
  const pencil = zone => stage.locator('.bk-page-pencil[data-zone="' + zone + '"]');
  const board = stage.locator('.bk-board');
  const revisit = new Map();
  const observations = [];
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
  const open = async zone => {
    if (pencilY(zone) !== undefined) await tap(pencil(zone));
    else await tapBox(qs.get(zone).regions.find(r => r.id === pageGroups(zone)[0][0]).box, false);
    await pad.waitFor();
    assert.equal(await pad.getAttribute('data-zone'), zone);
  };
  const demonstration = () => guide.locator('.bk-roll-current .bk-lesson-answer > span').allTextContents();
  const follow = async (zone, button, start = 0, single = false) => {
    const past = [];
    let before = await played(board);
    await tap(button);
    for (;;) {
      console.log(engine, zone, '跟着学', start);
      const frames = followFrames(zone, start, qs.get(zone).explanation.follow);
      const at = '.bk-lesson-guide[data-zone="' + zone + '"][data-start="' + start + '"]';
      await stage.locator(at + '[data-paused=false]').waitFor();
      const [history] = await Promise.all([
        guide.locator('.bk-roll-past').evaluateAll(els => els.map(el => +el.dataset.start)),
        checkGuideActions(guide),
      ]);
      assert.deepEqual(history, past);
      for (const frame of frames.filter(f => f.action)) {
        const action = stage.locator(at + '[data-step="' + frame.step + '"] .bk-page-action');
        const { from, to } = await touchCue(action, 22000);
        assert.equal(await action.getAttribute('aria-label', { timeout: 22000 }), frame.speech, zone + ' 跟学要用本题的讲词');
        if (to) await dragGrid(from.x, from.y, to.x - from.x, to.y - from.y);
        else await page.touchscreen.tap(from.x, from.y);
      }
      // 示范讲完会自动换问。在同一次读取中核对入口和内容，不能等气泡检查完才读下一问的空白板。
      const boardText = await stage.locator(at + '[data-demo=ready] .bk-roll-current .bk-lesson-answer')
        .evaluate(el => [...el.children].map(line => line.textContent), undefined, { timeout: 30000 });
      assert.deepEqual(boardText, frames.at(-1).demo, zone + ' 示范 ' + start);
      const next = nextGuideStart(zone, start);
      if (single) assert.equal(next, undefined, '自评只听自己点的那一行');
      // 长表题的下一问会自动开始。截图前记录已播次数，避免截图期间切题而漏计下一问第一句。
      const [after, medals] = await Promise.all([played(board), medal(zone).count(), checkGuideEnding(page, guide, next === undefined)]);
      const speeches = frames.reduce((n, f) => n + Number(!!f.speech) + (f.counts?.length ?? 0), 0);
      assert.ok(after - before >= speeches, zone + ' 每次操作的数数和讲解都要播完');
      assert.equal(medals, 0);
      await shot(zone + '-示范-' + start);
      if (next === undefined) break;
      assert.ok(next > start);
      past.push(start);
      before = after;
      start = next;
    }
    if (!single) {
      const steps = qs.get(zone).explanation.methods[0].steps;
      assert.deepEqual([...past, start], steps.flatMap((s, i) => s.hit ? [i] : []), zone + ' 逐问走完原稿入口');
    }
    // 纯跟学的栏目没有答卷可转屏。连续讲解和逐项自评都在最后一问检查视口与示范。
    if (!pageGroups(zone).length && (!single || start === bookPlan(zone).starts.at(-1))) {
      const last = await demonstration();
      await rotate(page, guide, async width => {
        assert.equal(await guide.getAttribute('data-start'), String(start), zone + ' 转屏保留当前问');
        assert.deepEqual(await demonstration(), last);
        assert.ok(await guide.locator('.bk-guide-roll').evaluate(el => el.scrollWidth <= el.clientWidth + 1), zone + ' 跟学横向越界');
        await shot(zone + '-讲完-' + width);
      });
    }
    await closeGuide(page, guide, pad);
  };
  for (const zone of zones) await number(zone).waitFor({ state: 'attached' });
  await shot(mathPage + '-打开');
  for (const zone of zones) {
    const plan = bookPlan(zone), q = qs.get(zone), groups = pageGroups(zone);
    if (plan.layout === 'relations' && plan.model.kind === 'reflection') {
      const rows = stage.locator('.bk-reflection-row');
      assert.equal(await rows.count(), plan.starts.length - 1);
      await follow(zone, number(zone), 0, true);
      for (const [i, start] of plan.starts.slice(1).entries()) {
        const row = stage.locator('.bk-reflection-row[data-row="' + i + '"]');
        await follow(zone, row, start, true);
      }
    } else if (!batch || !groups.length) await follow(zone, number(zone));
    if (plan.notes?.length || notes[zone]) {
      observations.push(await observeNotes({ page, stage, shot, tapBox }, q, plan, notes[zone]));
    }
    if (!groups.length) {
      assert.equal(await pencil(zone).count(), 0);
      continue;
    }
    await open(zone);
    const check = await answer(page, pad, q, groups.flat().map(id => sheet.page + '.' + id), shot, dragGrid);
    if (check) revisit.set(zone, check);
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
  for (const [zone, check] of revisit) {
    await open(zone);
    await check();
    await pad.locator('.bk-page-close').tap();
    await pad.waitFor({ state: 'detached' });
  }
  for (const check of observations) await check();
  assert.deepEqual(failures, []);
  console.log(engine, mathPage, '跟学、答卷与重进通过');
}
