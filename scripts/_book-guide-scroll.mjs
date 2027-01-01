/**
 * 数学课本在临时家庭用真实手势跟学。旧页只能看，暂停要同时拦住语音和换问，
 * 避免只验证最后一幅答案，却漏掉回看时重播、自动跳过动作或指错提问位置。
 */
import assert from 'node:assert/strict';
import { played } from './_book-hand-in.mjs';
import { checkGuideEnding } from './_book-squares.mjs';

export async function reviewGuide({ page, stage, guide, q, shot, speak, dragGrid, engine, atDemo, finished = false }) {
  const roll = guide.locator('.bk-guide-roll');
  const now = () => guide.evaluate(el => [el.dataset.start, el.dataset.step, el.dataset.demo]);
  const state = await now();
  if (!atDemo && engine === 'chromium') {
    // 文字一侧能上下翻。整行都是数轴操作区时，从露出的上一问起手。
    const box = await roll.boundingBox();
    const y = await roll.evaluate(el => {
      const r = el.getBoundingClientRect(), x = r.left + r.width * .87, y = r.height * .55;
      if (!document.elementFromPoint(x, r.top + y)?.closest('.bk-roll-origin')) return y;
      const visible = [...el.querySelectorAll('.bk-roll-past')].at(-1).getBoundingClientRect();
      return (Math.max(r.top, visible.top) + Math.min(r.bottom, visible.bottom)) / 2 - r.top;
    });
    await dragGrid(box.x + box.width * .87, box.y + y, 0, box.height * .32);
    await guide.locator('.bk-guide-roll[data-review]').waitFor({ timeout: 2000 });
    await page.waitForTimeout(350);
  }
  await roll.evaluate(el => { el.scrollTop = 0; });
  const paused = stage.locator('.bk-page-guide[data-paused=true] .bk-guide-roll[data-review="0"]');
  await paused.waitFor({ timeout: 2500 });
  const voice = await played(guide);
  assert.equal(await guide.locator('.bk-touch-cue, .bk-page-action').count(), 0);
  if (atDemo) {
    const button = guide.locator('.bk-explore-next');
    if (await button.count()) assert.ok(await button.isDisabled(), '回看时不能换问');
  } else {
    const size = page.viewportSize();
    for (const viewport of [{ width: 768, height: 1024 }, size]) {
      await page.setViewportSize(viewport);
      await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, viewport.width);
      await page.waitForTimeout(220);
      await paused.waitFor({ timeout: 2000 });
      const first = viewport !== size;
      await checkGuideEnding(page, guide, finished && first);
      await shot(q.id + (finished ? '-讲完回看' : '-回看首组') + viewport.width);
      if (finished && first) {
        // 停在首组时，配音的时钟暂停，气泡仍应按时消失。转回横屏也不再弹。
        await page.locator('#stage.paper-feedback').waitFor({ state: 'detached', timeout: 4000 });
      }
    }
  }
  assert.equal(await played(guide), voice, '回看时不能播放新的台词');
  if (speak && !atDemo && q.id === '80-1.5') {
    const { run } = await speak('棋图回看提问');
    const steps = q.explanation.methods[0].steps;
    assert.ok(run.prompt.includes('在回看「' + steps[0].hit + '」') && run.prompt.includes('讲解停在「' + steps[+state[0]].hit + '」'),
      run.prompt.slice(-1600));
    await paused.waitFor({ timeout: 2000 });
  }
  assert.deepEqual(await now(), state, '回看、转屏和提问不能跳过当前动作或示范');
  await roll.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await stage.locator('.bk-page-guide[data-paused=false] .bk-guide-roll:not([data-review])').waitFor({ timeout: 4500 });
  assert.deepEqual(await now(), state, '回到当前组接着原来的步骤');
}
