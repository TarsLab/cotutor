/**
 * 单元练习用实书模拟交卷。点阵换序、圆片换算法，等分和排序直接用指针完成。
 * 交卷探针同时检查完整题面和数学老师播放。识图与开放题判断仅用替身。
 */
import assert from 'node:assert/strict';
import { pageNumber } from '../src/schema/book-squares.ts';
import { expectMissing, handIn } from './_book-hand-in.mjs';
import { writeBlank, writeLine } from './_book-squares.mjs';

const whole = process.argv.includes('--batch');
const cube = whole ? { question: '买3个魔方需要多少元', written: '21', expression: '7×3', unit: '元' }
  : { question: '一个魔方共有多少个小正方形', written: '54', expression: '6×9', unit: '个' };
const values = {
  '89-1': ['8','7','45','6','56','5','9','60','5','21','4','7'],
  '89-2': ['48÷6=8','6×8=48','48÷8=6','8×6=48'],
  '89-3': [whole ? '9+18+19=46' : '9×5+1=46','46'],
  '90-1': ['24÷3=8','8','8÷4=2','2'],
  '90-2': ['40÷8=5','5'],
  '90-4': ['6×4=24','42','42÷6=7','7'],
  '90-5': ['8×3=24','24','24÷4=6','6'],
};

export function reviewAnswers(zone) {
  if (zone === '90-3') return [JSON.stringify({ rows: [{ index: 0, ...cube, verdict: 'correct' }] })];
  return values[zone] ? [values[zone].join('\n')] : [];
}

async function move(page, a, b) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 9 });
  await page.mouse.up();
}

async function rotate(page, pad) {
  const original = page.viewportSize();
  for (const view of [{ width: 768, height: 1024 }, original]) {
    await page.setViewportSize(view);
    await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, view.width);
    assert.ok(await pad.locator('.bk-lesson-question').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  }
}

async function draw({ page, pad, eraser, open, groups }) {
  const boards = pad.locator('.bk-cut-boards svg');
  assert.equal(await boards.count(), 3);
  const draw = async (i, x, y, u, v) => {
    const rect = await boards.nth(i).boundingBox();
    const point = (x, y) => ({ x: rect.x + rect.width * x, y: rect.y + rect.height * y });
    await move(page, point(x, y), point(u, v));
  };
  // 先画偏一条再擦去，然后画出与老师不同的横向二等分和十字四等分。
  await draw(0, .26, -.05, .22, .97);
  await eraser.tap();
  await boards.nth(0).tap({ position: { x: (await boards.nth(0).boundingBox()).width / 4, y: 30 } });
  assert.equal(await boards.locator('path').count(), 0);
  assert.equal(await eraser.isVisible(), false);
  await draw(0, .97, .51, .03, .48);
  await draw(1, .46, .96, .54, .03);
  await draw(1, .02, .5, .98, .48);
  await rotate(page, pad);
  await pad.locator('.bk-page-close').tap();
  await open(groups[0]);
  assert.equal(await boards.locator('path').count(), 3, '收起再开，横线和十字仍在原位');
  for (const x of [.25,.5,.75]) await draw(2, x, .02, x, .98);
  await draw(2, .02, .5, .97, .5);
  assert.equal(await boards.locator('path').count(), 7);
}

async function sort({ page, pad, eraser, open, groups, q }) {
  const cards = pad.locator('.bk-card-tray button'), slots = pad.locator('.bk-card-ranks button');
  const center = async button => {
    const rect = await button.boundingBox();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  };
  await cards.nth(0).tap();
  await eraser.tap();
  await slots.nth(0).tap();
  assert.equal(await eraser.isVisible(), false);
  await move(page, await center(cards.nth(5)), await center(slots.nth(0)));
  for (const n of [0,3,2,1,4,6]) await cards.nth(n).tap();
  const order = ['63÷9','54÷9','36÷4','24−6','8×3','7×7','9×8'];
  assert.deepEqual(await slots.allTextContents(), order);
  await rotate(page, pad);
  await pad.locator('.bk-page-close').tap();
  await open(groups[0]);
  assert.deepEqual(await slots.allTextContents(), order, '重开按孩子摆的次序恢复');
  assert.equal((await (await handIn(page, pad, q)).json()).medal, false);
  await move(page, await center(slots.nth(1)), await center(slots.nth(0)));
  assert.deepEqual(await slots.allTextContents(), [order[1],order[0],...order.slice(2)]);
}

export async function reviewPaper(args) {
  const { page, pad, shot, q, groups } = args;
  const zone = q.id, ids = groups.flat().map(id => pageNumber(zone) + '.' + id);
  const sheet = pad.locator('.bk-answer-sheet');
  if (zone === '89-4') await draw(args);
  else if (zone === '89-5') await sort(args);
  else if (zone === '90-3') {
    const oral = pad.locator('.bk-lesson-oral');
    await oral.fill(cube.question);
    await oral.press('Enter');
    assert.equal(await pad.locator('.bk-open-unit').textContent(), cube.unit);
    await expectMissing(page, pad, '答数');
    await writeBlank(page, pad, ids[1], cube.written);
  } else if (await sheet.count()) {
    assert.equal(await sheet.locator('svg').count(), ids.length);
    for (const [i, id] of ids.entries()) {
      const surface = sheet.locator('svg[data-cell="' + id + '"]');
      const rect = await surface.boundingBox();
      if (i % 2 === 0) {
        assert.ok(rect.width >= page.viewportSize().width * .98);
        rect.x += rect.width * .18;
        rect.width *= .64;
        rect.y += rect.height * .16;
        rect.height *= .68;
      }
      await writeLine(page, surface, rect, values[zone][i]);
    }
  } else {
    for (const [i, id] of ids.entries()) await writeBlank(page, pad, id, values[zone][i]);
  }
  await shot(zone + '-整题');
  const response = await handIn(page, pad, q);
  assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), ids);
  const result = await response.json();
  assert.equal(result.medal, true, zone + JSON.stringify(result));
  if (zone === '90-3') assert.equal(result.openAnswers[ids[1]].unit, cube.unit);
}
