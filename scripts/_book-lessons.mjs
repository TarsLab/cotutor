/**
 * 人教二上新增互动页的触屏验收。由 probe-book-explanation.mjs 在临时家庭启动。
 * 识图用固定转录，手势、笔迹保存、配音、批改、重进原书和勋章走正式链路。
 */
import assert from 'node:assert/strict';
import { walkZones } from '../src/schema/zones.ts';
import { pageZones, pageGroups, questionAnchor, extraPaper } from '../src/schema/book-squares.ts';
import { lessonFrames } from '../src/schema/book-lesson-steps.ts';
import { touchCue, writeNumber } from './_book-squares.mjs';

// 交换乘数，牙刷题选另一种装法，不能把示范值当成唯一解。
const rows = {
  '39-1': ['3 6 2 3', '3 6 2 3'], '39-2': ['6 24 4 6', '3 9 3 3'],
  '39-3': ['5 2 10 5 2', '2 5 10 2 5'],
  '74-1.1': ['28 35 42', '28 35 42'], '74-1.2': ['2 7 14', '7 3 21'],
  '79-1.1': ['9 18 27', '36 45 54', '63 72 81'], '79-1.2': ['6 7 42', '7 9 63'],
  '79-1.3': [JSON.stringify({ item: '草莓', cakes: 7, equation: '3×7=21' })],
  '79-1.4': ['7 7 8', '6 8 9'],
};
export function lessonAnswers(n) {
  return pageZones(n + 5).flatMap(z => rows[z]?.map(s => s.replaceAll(' ', '\n')) ?? []);
}

async function equation(page, svg) {
  const rect = await svg.boundingBox();
  for (const line of [
    [[0,0],[5,0],[2,4],[5,6],[4,9],[0,10]], [[8,2],[13,8]], [[13,2],[8,8]],
    [[16,0],[22,0],[18,10]], [[25,3],[30,3]], [[25,6],[30,6]],
    [[33,2],[35,0],[38,2],[33,10],[39,10]], [[41,2],[44,0],[44,10]],
  ]) {
    for (const [i, [x, y]] of line.entries()) {
      await page.mouse.move(rect.x + rect.width * (.25 + x * .011), rect.y + rect.height * (.2 + y * .05));
      if (!i) await page.mouse.down();
    }
    await page.mouse.up();
  }
}

export async function probeLesson({ page, stage, shot, engine, tile, mathPage, sheet, tapBox, dragGrid, failures, speak }) {
  page.setDefaultTimeout(12000);
  const zones = pageZones(sheet.page), qs = new Map();
  walkZones(sheet.zones, q => qs.set(q.id, q));
  const guide = stage.locator('.bk-lesson-guide'), pad = stage.locator('.bk-lesson-paper');
  const medal = zone => stage.locator('.bk-square-medal[data-earned=true][data-zone="' + zone + '"]');
  const pencil = zone => stage.locator('.bk-page-pencil[data-zone="' + zone + '"]');
  const number = zone => stage.locator('.bk-page-number[data-zone="' + zone + '"]');
  const errors = [];
  page.on('response', res => {
    if (res.url().includes('/grid-grade?') && !res.ok()) errors.push(res.status() + ' ' + res.url());
  });
  for (const zone of zones) await number(zone).waitFor({ state: 'attached' });
  await shot(mathPage + '-打开');
  for (const zone of zones) {
    console.log(engine, zone, '跟着学');
    const q = qs.get(zone), [x, y] = questionAnchor(zone, q.box);
    await tapBox([x, y, x, y], false);
    await guide.waitFor();
    assert.equal(await guide.getAttribute('data-zone'), zone);
    assert.equal(await guide.getAttribute('data-start'), '0');
    await shot(zone + '-跟学');
    for (const frame of lessonFrames(zone, 0).filter(f => f.action)) {
      const action = stage.locator('.bk-lesson-guide[data-step="' + frame.step + '"] .bk-page-action');
      await action.waitFor();
      const { from, to } = await touchCue(action);
      if (to) await dragGrid(from.x, from.y, to.x - from.x, to.y - from.y);
      else await page.touchscreen.tap(from.x, from.y);
    }
    const write = guide.locator('.bk-lesson-write');
    await write.waitFor({ timeout: 22000 });
    await shot(zone + '-示范');
    assert.equal(await medal(zone).count(), 0);
    await write.tap();
    await pad.waitFor();
    assert.equal(await pad.getAttribute('data-zone'), zone);
    assert.equal(await pad.locator('.bk-page-field > path, .bk-lesson-work > path, .bk-touch-cue').count(), 0);
    await shot(zone + '-自己写');
    if (engine === 'chromium') {
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.waitForTimeout(300);
      await shot(zone + '-竖屏');
      assert.ok((await pad.locator('svg.bk-lesson-work').boundingBox()).width >= 766);
      await page.setViewportSize({ width: 1024, height: 768 });
      await page.waitForTimeout(300);
    }
    const groups = pageGroups(zone);
    for (const [i, ids] of groups.entries()) {
      const open = async () => {
        if (extraPaper(zone)) await pencil(zone).tap();
        else await tapBox(q.regions.find(r => r.id === ids[0]).box, false);
        await pad.waitFor();
      };
      if (i || extraPaper(zone)) {
        if (await pad.isVisible()) {
          await pad.locator('.bk-page-close').tap();
          await pad.waitFor({ state: 'detached' });
        }
        await open();
      }
      assert.equal(await pad.getAttribute('data-group'), String(i));
      console.log(engine, zone, '自己写', i);
      if ((zone === '39-1' && !i) || (zone === '39-2' && i)) {
        const tray = pad.locator('[data-tray="0"]');
        await tray.tap();
        await pad.locator('[data-piece="0"][data-slot="0"]').waitFor();
        await pad.locator('.bk-page-close').tap();
        await pad.waitFor({ state: 'detached' });
        await open();
        await pad.locator('[data-piece="0"][data-slot="0"]').waitFor();
      }
      if (zone === '74-1.3') {
        for (const [leaf, flower] of [1, 0, 3, 4, 2].entries()) {
          await pad.locator('[data-leaf="' + leaf + '"]').tap();
          await pad.locator('[data-flower="' + flower + '"]').tap();
        }
      } else if (zone === '74-2' || zone === '79-1.3') {
        await pad.locator('.bk-lesson-oral').fill(zone === '74-2' ? '四七二十八' : '一共有多少颗草莓？');
        if (zone === '79-1.3') await equation(page, pad.locator('svg.bk-lesson-work'));
      } else {
        const values = rows[zone][i].split(' ');
        for (const [j, id] of ids.entries()) {
          const field = pad.locator('.bk-page-field[data-cell="' + sheet.page + '.' + id + '"]');
          await writeNumber(page, field, values[j]);
        }
      }
      if (extraPaper(zone)) {
        await pad.locator('.bk-page-close').tap();
        await pad.waitFor({ state: 'detached' });
        await open();
        if (zone === '74-1.3') assert.equal(await pad.locator('.bk-lesson-links svg path').count(), 5);
        else assert.ok(await pad.locator('.bk-lesson-oral').inputValue());
      }
      await shot(zone + '-提交' + i);
      if (zone === '79-1.3') {
        const paths = () => pad.locator('.bk-lesson-work path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
        const before = await paths();
        assert.equal(before.length, 8);
        await page.setViewportSize({ width: 768, height: 1024 });
        await page.waitForTimeout(300);
        assert.deepEqual(await paths(), before);
        await shot('蛋糕-转屏后');
        await page.setViewportSize({ width: 1024, height: 768 });
      }
      if (speak && i === 0 && (zone === zones[0] || zone === '74-1.3' || zone === '79-1.3')) {
        const { run } = await speak(zone);
        if (zone === '74-1.3') assert.ok(run.prompt.includes('7×6连到42'));
        if (zone === '79-1.3') assert.ok(run.prompt.includes('一共有多少颗草莓'));
        if (zone === '39-1') assert.ok(run.prompt.includes('从左到右各有1、0个'));
        assert.ok(run.prompt.includes('教学重点') && run.prompt.includes('正在无提示作答') && run.boards.length);
      }
      const posted = page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('/grid-grade?') && r.ok() &&
        r.json().then(g => g.verdict !== 'pending'));
      await pad.locator('.bk-page-submit').tap();
      const result = await (await posted).json();
      assert.equal(result.verdict, 'correct', JSON.stringify(result));
      assert.equal(result.medal, i === groups.length - 1);
      await page.waitForTimeout(300);
    }
    if (await pad.isVisible()) await pad.locator('.bk-page-close').tap();
    await medal(zone).waitFor({ state: 'attached' });
    if (extraPaper(zone)) assert.equal(await pencil(zone).getAttribute('data-written'), 'true');
    await shot(zone + '-勋章');
  }
  await page.locator('#st-x').tap();
  await page.locator('#stage.on').waitFor({ state: 'hidden' });
  await page.locator(tile).tap();
  for (const z of zones) {
    await medal(z).waitFor({ state: 'attached' });
    if (z === '74-1.3') assert.equal(await stage.locator('line[data-link]').count(), 5);
    if (extraPaper(z)) assert.equal(await pencil(z).getAttribute('data-written'), 'true');
    else for (const id of pageGroups(z).flat()) await stage.locator('.bk-cells [data-cell="' + sheet.page + '.' + id + '"]').first().waitFor({ state: 'attached' });
  }
  assert.deepEqual(failures, []);
  assert.deepEqual(errors, []);
  console.log(engine, mathPage, '跟学、独立答卷、勋章与重进通过');
}
