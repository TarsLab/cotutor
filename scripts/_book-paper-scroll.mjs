/**
 * 真书探针验「自己写」的连续题面。用实际命中、滚动和转屏验证切空与避让，
 * 避免在检查选中位置前用 Playwright 自动滚动替孩子把格子移到白板上方。
 */
import assert from 'node:assert/strict';

// 批改结论要和被标出的原笔一起看清。不能用 tap 自动滚开遮挡后再读坐标。
export async function selectedCell(pad) {
  const field = pad.locator('.bk-blank-target[aria-pressed=true] .bk-page-field');
  await field.waitFor({ timeout: 2500 });
  const note = pad.locator('.bk-paper-feedback > span');
  await note.evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)));
  const view = await pad.locator('.bk-lesson-question').boundingBox();
  const box = await field.boundingBox(), reply = await note.boundingBox();
  assert.ok(box.y >= view.y - 1 && box.y + box.height <= view.y + view.height + 1,
    '讲评时应完整看见待补或订正的空 ' + JSON.stringify({ box, view }));
  assert.ok(box.x + box.width <= reply.x || reply.x + reply.width <= box.x ||
    box.y + box.height <= reply.y || reply.y + reply.height <= box.y,
    '老师的气泡不能挡住需要订正的原笔 ' + JSON.stringify({ box, reply }));
  return field.getAttribute('data-cell');
}

// 白板浮在原题上方时，元素可能在视口中却被白板挡住。只在点按前滚到可见区域。
export async function tapBlank(target) {
  await target.evaluate(el => {
    const view = el.closest('.bk-lesson-question');
    if (!view) return;
    const desk = view.parentElement.querySelector('.bk-blank-desk');
    const { top, bottom } = view.getBoundingClientRect();
    const end = Math.min(bottom, desk?.getBoundingClientRect().top ?? bottom);
    const box = el.getBoundingClientRect();
    if (box.top < top || box.bottom > end) view.scrollTop += (box.top + box.bottom - top - end) / 2;
  });
  await target.tap();
}

export async function paperScroll({ page, pad, engine, zone, shot }) {
  const view = pad.locator('.bk-lesson-question');
  const zoom = pad.locator('.bk-blank-zoom');
  const field = () => zoom.getAttribute('data-cell');
  const strokes = () => pad.locator('.bk-page-field path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  const old = await strokes(), selected = await field();
  const targets = view.locator('.bk-times-row .bk-blank-target');
  // 老师签在外层，交卷键在舞台。用两层真实命中检查，不能试点未写时禁用的交卷键。
  const controls = [pad.locator('.bk-page-submit')];
  if (!process.argv.includes('--ink-http')) controls.push(page.locator('#cv-hold'));
  const positions = new Map();
  const checkTools = async () => {
    const key = JSON.stringify(page.viewportSize());
    const boxes = await Promise.all(controls.map(control => control.evaluate(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const cx = x + width / 2, cy = y + height / 2;
      const frame = window.frameElement;
      const rect = frame?.getBoundingClientRect();
      const hit = el.contains(document.elementFromPoint(cx, cy)) &&
        (!frame || parent.document.elementFromPoint(cx + rect.x, cy + rect.y) === frame);
      return { x, y, width, height, hit };
    })));
    assert.ok(boxes.every(b => b.hit), '老师签和交卷键不能被答卷或白板遮挡 ' + JSON.stringify(boxes));
    if (positions.has(key)) assert.deepEqual(boxes, positions.get(key), '白板开合、切空与滚动不能移动老师签和交卷键');
    else positions.set(key, boxes);
  };
  await checkTools();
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
  await tapBlank(targets.nth(1));
  await tapBlank(targets.nth(2));
  await page.waitForTimeout(250);
  assert.deepEqual(await arrow(), [await field()], '快速换空后，只有当前空有短时箭头');
  await checkTools();
  await shot(zone + '-选空箭头');
  await page.waitForTimeout(1200);
  assert.deepEqual(await arrow(), [], '箭头自行隐去');

  await pad.locator('.bk-lesson-heading span').tap();
  await zoom.waitFor({ state: 'hidden', timeout: 1800 });
  assert.deepEqual(await strokes(), old, '轻点题面收起白板，保留原笔');
  await checkTools();
  const landscape = page.viewportSize();
  // 大屏可能刚好放下整题。用较矮的横屏窗口验证滚动。
  if (await view.evaluate(el => el.scrollHeight - el.clientHeight < 30)) {
    await page.setViewportSize({ width: 1024, height: 480 });
    await page.waitForTimeout(200);
  }
  const scroll = () => view.evaluate(el => el.scrollTop);
  const box = await view.boundingBox();
  const x = box.x + box.width * .5, y = box.y + box.height * .65;
  const start = await scroll();
  await checkTools();
  if (engine === 'chromium') {
    const touch = await page.context().newCDPSession(page);
    try {
      for (let i = 0; i <= 6; i++) {
        await touch.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y: y - 40 * i }],
        });
        await page.waitForTimeout(32);
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await touch.detach(); }
  } else {
    // 移动版 WebKit 不支持 Playwright 滚轮，直接滚动原题容器，手势命中留给 Chromium 验证。
    await view.evaluate(el => el.scrollBy(0, 220));
  }
  await page.waitForTimeout(450);
  assert.ok(await scroll() > start, '向上滑动浏览下方各行');
  assert.equal(await zoom.count(), 0, '滑过空格不弹出白板');
  await checkTools();
  assert.deepEqual(await strokes(), old);

  const last = targets.last();
  const id = await last.locator('.bk-page-field').getAttribute('data-cell');
  await last.tap();
  await zoom.waitFor();
  await checkTools();
  for (const size of [landscape, { width: 768, height: 1024 }, landscape]) {
    await page.setViewportSize(size);
    await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, size.width);
    await page.waitForTimeout(180);
    assert.equal(await field(), id);
    await checkTools();
    const r = await last.boundingBox(), area = await view.boundingBox(), desk = await pad.locator('.bk-blank-desk').boundingBox();
    assert.ok(r.y >= area.y - 1 && r.y + r.height <= Math.min(area.y + area.height, desk.y) + 1,
      '末格打开白板和转屏后仍完整可见 ' + JSON.stringify({ r, area, desk }));
    await shot(zone + '-末格避让' + size.width);
  }
  await pad.locator('.bk-lesson-heading span').tap();
  await zoom.waitFor({ state: 'hidden' });
  await view.locator('.bk-blank-target:has(.bk-page-field[data-cell="' + selected + '"])').tap();
  assert.equal(await field(), selected);
  await checkTools();
  assert.deepEqual(await strokes(), old);
}
