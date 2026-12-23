/**
 * 复习题从原书进入，用模拟笔迹写答卷。听写的问题和计算、连线和手写共用整卷。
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
const flock = {
  index: 2, question: '鸡和鸭一共有多少只', written: '27',
  expression: '9+18', unit: '只', verdict: 'correct',
};
const questionFor = zone => zone === '95-1' ? life : zone === '98-3' ? flock : undefined;
const values = {
  '95-1': ['27','28','42','64','3','4','6','53','25','15'],
  '95-2': ['分类','一位数','两位数','张数','9','11'],
  '96-1': ['24','3','×','8','24','4','24','÷','6','4','6','24','÷','4','6'],
  '96-2': ['3','4','6','32','35','16','9','8','5','8'],
  '97-1': ['6','63','20','18','5', '36','6','45','5','24', '42','48','6','23','23'],
  '97-2': ['×','＝','＞','＜','÷','＞','＜','＝'],
  '97-3': ['55','80','78','54','8','16'],
  '97-4': ['2','2'], '97-5': ['4','9'],
  '97-6': ['米','厘米','厘米','厘米','米'],
  // 换一套与示范不同的住户，方向仍按房子相对于小鸡家的位置填写。
  '98-1': ['羊','狗','兔','猫','北','南','西','东'],
  '98-2': ['1','4','7','3','6','车顶','有牌','无牌','7','14'],
  '98-3': ['3+6=9','9','3×6=18','18'],
};
export function practiceAnswers(zone) {
  const written = values[zone];
  if (zone === '95-2') return [JSON.stringify({
    written, left: [1,2,3,4,5,6,7,8,9], right: [10,11,12,13,14,15,16,17,18,19,20], valid: true,
  })];
  if (zone === '98-2') return [JSON.stringify({
    written, left: [2,3,5,10,13,15,16], right: [1,4,6,7,8,9,11,12,14,17,18,19,20,21], valid: true,
  })];
  const open = questionFor(zone);
  return [written.join('\n'), ...(open ? [JSON.stringify({ rows: [open] })] : [])];
}

async function rotate(page, pad, check) {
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
    if (check) await check();
  }
}

async function measure(page, pad, shot, row) {
  const ruler = pad.locator('.bk-measure-ruler');
  const segment = pad.locator('.bk-measure-segment path').nth(row);
  const box = await ruler.boundingBox(), line = await segment.boundingBox();
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const to = { x: from.x - 14, y: line.y + box.height / 2 + 21 };
  const top = () => pad.locator('.bk-lesson-question').evaluate(e => e.scrollTop);
  const before = await top();
  assert.equal(await ruler.getAttribute('data-row'), String(row - 1));
  if (page.context().browser().browserType().name() === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    try {
      for (let i = 0; i <= 6; i++) {
        const x = from.x + (to.x - from.x) * i / 6, y = from.y + (to.y - from.y) * i / 6;
        if (row) await cdp.send('Input.dispatchMouseEvent', { type: i ? 'mouseMoved' : 'mousePressed',
          pointerType: 'pen', x, y, button: i ? 'none' : 'left', buttons: 1, force: .6 });
        else await cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y }] });
      }
      if (row) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', pointerType: 'pen', button: 'left', ...to });
      else await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await cdp.detach(); }
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
  }
  await pad.locator('.bk-measure-ruler[data-row="' + row + '"]').waitFor();
  assert.equal(await top(), before, '从尺子上起手不滚卷面');
  assert.equal(await pad.locator('.bk-page-field:has(path)').count(), row, '拖尺不代填，也不擦掉上一空');
  const aligned = async () => {
    // Chromium 对 SVG path 的外框会算进笔画边缘。量的是端点的中心，和刻度线用相同的屏幕坐标。
    const rect = await segment.evaluate(path => {
      const { x, y, width, height } = path.getBBox();
      const transform = path.getScreenCTM();
      const left = new DOMPoint(x, y + height / 2).matrixTransform(transform);
      const right = new DOMPoint(x + width, y + height / 2).matrixTransform(transform);
      return { left: left.x, right: right.x, y: left.y };
    });
    for (const n of [0, Number(values['97-5'][row])]) {
      const mark = await ruler.locator('span').nth(n).evaluate(el => {
        const box = el.getBoundingClientRect();
        return box.x + box.width / 2;
      });
      assert.ok(Math.abs(mark - (n ? rect.right : rect.left)) < 2, '线段端点和读数保持同一比例 ' + JSON.stringify({ n, mark, rect }));
    }
    assert.ok(await ruler.evaluate(el => el.getBoundingClientRect().y) > rect.y, '读数时尺子不压在线段上');
  };
  await aligned();
  await rotate(page, pad, aligned);
  await shot('97-5-量线段' + row);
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
  const open = questionFor(zone);
  if (!open) assert.equal(await pad.locator('.bk-blank-zoom').getAttribute('data-cell'), fields[0]);
  if (zone === '98-2') assert.equal(await pad.locator('.bk-car-task canvas[data-ready]').count(), 6);
  for (const [i, value] of values[zone].entries()) {
    if (zone === '97-5') await measure(page, pad, shot, i);
    await writeBlank(page, pad, fields[i], value);
  }
  if (open) {
    const question = pad.locator('.bk-lesson-oral');
    await question.fill(open.question);
    await question.press('Enter');
    assert.equal(await question.inputValue(), open.question);
    assert.equal(await pad.locator('.bk-oral-block span').textContent(), open.question + '？');
    assert.equal(await pad.locator('.bk-open-unit').textContent(), open.unit);
    await writeBlank(page, pad, ids.at(-1), open.written);
  }
  if (links) await match(args);
  else await rotate(page, pad, zone === '98-1' ? async () => {
    const centers = await pad.locator('.bk-room-map').evaluate(el => {
      const { top, left, width, height } = el.getBoundingClientRect();
      return Array.from(el.querySelectorAll('button'), button => {
        const b = button.getBoundingClientRect();
        return [Math.round((b.left + b.width / 2 - left) / width * 100), Math.round((b.top + b.height / 2 - top) / height * 100)];
      });
    });
    assert.deepEqual(centers, [[50,24],[50,87],[19,56],[81,56]], '转屏后姓名留在原图的四间房里');
  } : undefined);
  await shot(zone + '-整题');
  const response = await handIn(page, pad, q);
  assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), links ? [ids[1]] : ids);
  const result = await response.json();
  assert.equal(result.medal, true, zone + JSON.stringify(result));
  if (open) assert.equal(result.openAnswers[ids.at(-1)].unit, open.unit);
}
