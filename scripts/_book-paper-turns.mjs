/**
 * 「自己写」翻组验收。真书探针在临时家庭里按上半页的实际位置滑动，
 * 保留浏览器的命中、指针捕获和讲评时钟，避免用重开答卷冒充翻组。
 */
import assert from 'node:assert/strict';

export function paperTurns({ page, stage, pad, zone, dragGrid, shot }) {
  const zoom = pad.locator('.bk-blank-zoom');
  const desk = pad.locator('.bk-blank-window');
  const field = () => zoom.getAttribute('data-cell');
  const strokes = () => pad.locator('.bk-page-field path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  const group = i => stage.locator('.bk-lesson-paper[data-zone="' + zone + '"][data-group="' + i + '"]');
  const wait = async i => {
    await group(i).waitFor({ timeout: 5200 });
    await group(i).locator('.bk-lesson-question').evaluate(el =>
      Promise.allSettled(el.getAnimations({ subtree: true }).filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished)));
  };
  const swipe = async (from, to) => {
    const area = group(from).locator('.bk-lesson-question[data-swipe=true]');
    const row = await area.locator('.bk-times-row').boundingBox({ timeout: 2500 });
    const y = row.y + row.height / 2;
    await dragGrid(row.x + row.width * .55, y, 0, Math.sign(from - to) * 88);
    await wait(to);
  };
  const pick = async (type, i) => {
    await pad.locator('.bk-times-' + type + '[data-group="' + i + '"]').tap();
    await wait(i);
  };
  const preview = async () => {
    const old = await strokes(), selected = await field(), before = await desk.boundingBox();
    await swipe(0, 1);
    assert.deepEqual(await strokes(), [], '空白作答组没有老师示范的字迹');
    const targets = pad.locator('.bk-blank-target');
    // WebKit 可能不给出伪元素的合成透明度，直接核对起止事件。
    await pad.evaluate(root => {
      for (const name of ['animationstart', 'animationend', 'animationcancel']) {
        root.addEventListener(name, e => {
          if (e.animationName.endsWith('-blank') && e.pseudoElement === '::after')
            e.target.toggleAttribute('data-pointing', name === 'animationstart');
        });
      }
    });
    const arrow = () => pad.locator('[data-pointing]').evaluateAll(els => els.map(el =>
      getComputedStyle(el, '::after').pointerEvents === 'none' && el.querySelector('.bk-page-field').dataset.cell));
    await targets.nth(1).tap();
    await targets.nth(2).tap();
    await page.waitForTimeout(250);
    assert.deepEqual(await arrow(), [await field()], '快速换空后，只有当前空有短时箭头');
    await shot(zone + '-选空箭头');
    await page.waitForTimeout(1200);
    assert.deepEqual(await arrow(), [], '箭头自行隐去');
    const previous = pad.locator('.bk-times-preview[data-before=true]');
    assert.deepEqual(await previous.locator('path').evaluateAll(ps => ps.map(p => p.getAttribute('d'))), old,
      '相邻行保留前一组自己写的数字');
    await shot(zone + '-翻组预览');
    await pick('peek', 0);
    assert.deepEqual(await strokes(), old);
    assert.equal(await field(), selected, '翻回去仍在刚才写的那一空');
    assert.deepEqual(await desk.boundingBox(), before, '翻组不挪动白板');
  };
  const review = async i => {
    const old = await strokes();
    await swipe(i, i - 1);
    assert.equal(await pad.getAttribute('data-readonly'), 'true');
    assert.equal(await pad.locator('.bk-page-submit,.bk-lesson-resume,.bk-blank-clear').count(), 0);
    await swipe(i - 1, i);
    assert.deepEqual(await strokes(), old);
    assert.equal(await pad.locator('.bk-paper-number').getAttribute('data-medal'), 'true');
    assert.equal(await pad.locator('.bk-paper-feedback').count(), 0, '翻回看旧卷时不重复讲评');
  };
  const interrupt = async () => {
    await swipe(1, 0);
    // 已经主动回到二八。等过整段自动翻组的最长期限，旧计时器不能把人拉走。
    await page.waitForTimeout(3400);
    assert.equal(await pad.getAttribute('data-group'), '0', '手动翻页打断自动翻组');
    await pick('jump', 2);
  };
  const revise = async () => {
    const old = await strokes(), selected = await field();
    await swipe(1, 2);
    await swipe(2, 1);
    assert.equal(await field(), selected);
    assert.deepEqual(await strokes(), old, '翻回未订正的答卷，错式仍保留原笔');
    assert.ok(await pad.locator('.bk-page-submit').isDisabled(), '不重交旧笔');
  };
  const mirror = async () => {
    const wrap = pad.locator('xpath=ancestor::*[contains(@class, "kt-wrap")]');
    const left = await desk.boundingBox(), back = await pad.locator('.bk-page-close').boundingBox();
    const { width, height } = page.viewportSize();
    const mirrorDesk = async enabled => {
      // 老师在父页，气泡和白板在舞台，左右手设置要一起变。
      await page.evaluate(on => document.body.classList.toggle('hand-left', on), enabled);
      await wrap.evaluate((el, on) => el.classList.toggle('kt-hand-left', on), enabled);
    };
    const check = async mirrored => {
      const board = await desk.boundingBox();
      const note = await pad.locator('.bk-paper-feedback span').boundingBox();
      const send = await pad.locator('.bk-page-submit').boundingBox();
      const face = await page.locator('#stage .paper-face:visible, #stage #cv-hold:visible').boundingBox();
      for (const b of [face, note, send]) {
        assert.ok(b && b.y >= height * .48 && b.y + b.height <= height && b.x >= 0 && b.x + b.width <= width,
          '反馈和交卷键留在下半屏 ' + JSON.stringify(b));
        assert.ok(mirrored ? b.x >= board.x + board.width : b.x + b.width <= board.x, '老师反馈和交卷键在白板外侧');
      }
      assert.ok(note.y + note.height <= send.y || send.y + send.height <= note.y ||
        note.x + note.width <= send.x || send.x + send.width <= note.x, '讲评不遮交卷键');
      assert.ok(Math.abs(face.y + face.height / 2 - note.y - 40) < 2, '老师头像正对讲评气泡的尖角');
      assert.deepEqual(await pad.locator('.bk-page-close').boundingBox(), back);
      if (mirrored) assert.ok(Math.abs(board.x + left.x + left.width - width) < 2, '左手白板与右手白板镜像');
    };
    await check(false);
    try {
      await mirrorDesk(true);
      await check(true);
      await shot(zone + '-左手讲评');
    } finally {
      await mirrorDesk(false);
    }
    assert.deepEqual(await desk.boundingBox(), left);
  };
  return { wait, preview, interrupt, review, revise, mirror, field };
}
