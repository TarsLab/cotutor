/**
 * 第 84 页「跳格」从弧顶附近跟着小手做，验证起手后滑出数轴也不会翻到旧板书。
 * Chromium 用触屏验原生滚动与取消，WebKit 用鼠标验路径。由整页跟学探针调用。
 */
import assert from 'node:assert/strict';

export async function jumpTrack({ page, guide, action, engine, dragGrid, from, to, picture }) {
  assert.ok(to, '每跳只滑一次，不再要求轻点落点');
  const dx = to.x - from.x, scale = dx / (to.u - from.u);
  // 青蛙第三跳和兔子、袋鼠的最后一跳各试一次半路接上。其余仍从起点平滑。
  if (picture.end !== (picture.row ? 18 : 9)) return dragGrid(from.x, from.y, dx, 0);
  const roll = guide.locator('.bk-guide-roll');
  const cue = action.locator('.bk-touch-cue');
  const top = () => roll.evaluate(el => el.scrollTop);
  const x = from.x + dx / 2, y = from.y - 34 * scale;
  if (!picture.row) {
    if (engine === 'chromium') {
      const box = await roll.boundingBox();
      // 从兔子一行或上张板书起手，都应进入回看。回到底部后仍是青蛙 6 → 9。
      for (const start of [from.y + 112 * scale, box.y + box.height * .25]) {
        await dragGrid(x, start, 0, 130);
        await guide.locator('.bk-guide-roll[data-review]').waitFor({ timeout: 2000 });
        await page.waitForTimeout(350);
        await roll.evaluate(el => { el.scrollTop = el.scrollHeight; });
        await cue.waitFor({ timeout: 2000 });
      }
    }
    await dragGrid(x, y, -dx / 2, 0);
    await cue.waitFor({ timeout: 1500 });
  }
  // 回看后浏览器对末页小数像素会取整。只比较本次起手前后的位置。
  const initial = await top();
  const cdp = engine === 'chromium' && await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] });
  try {
    if (cdp && !picture.row) {
      await touch('touchStart', x, y);
      await cue.waitFor({ state: 'hidden', timeout: 1500 });
      await touch('touchMove', to.x, to.y);
      await touch('touchCancel');
      await cue.waitFor({ timeout: 1500 });
    }
    if (cdp) await touch('touchStart', x, y);
    else { await page.mouse.move(x, y); await page.mouse.down(); }
    await cue.waitFor({ state: 'hidden', timeout: 1500 });
    const move = (x, y) => cdp ? touch('touchMove', x, y) : page.mouse.move(x, y, { steps: 3 });
    // 先偏出这一行，再滑回。圆点应跟着弧线抬高，不能跟着手指跑到下一行。
    await move(x + dx * .18, from.y + 95 * scale);
    await page.waitForTimeout(80);
    assert.equal(await top(), initial, '落在当前行的滑动不能带走纸面');
    assert.ok(await action.locator('circle').first().evaluate(el => el.cy.baseVal.value) < from.v, '圆点应已离开基线');
    await move(to.x, to.y + 8);
    if (cdp) await touch('touchEnd');
    else await page.mouse.up();
  } finally { if (cdp) await cdp.detach(); }
  await guide.locator('.bk-roll-current .bk-lesson-answer span').first().waitFor({ timeout: 5000 });
  assert.equal(await top(), initial, '跳完仍在当前板书');
}
