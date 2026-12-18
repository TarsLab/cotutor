/** 统编语文手写测试步骤。用浏览器笔输入回放本机汉字中线，对照原页框、转屏后的笔迹和老师实际收到的图。 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bookCellsOf } from '../src/chalk/kit/book.ts';
import { walkZones, zonesKidPage } from '../src/schema/zones.ts';
const require = createRequire(import.meta.url);

/** 在安装包和每一课实际下发的格子之间核对。印刷范字只可查字，同页合篇共用的格只计一次。 */
export function checkCells(lessons, source, file) {
  const expected = new Set(), reached = new Set();
  for (const sheet of source) {
    const regions = [...(sheet.regions ?? [])];
    walkZones(sheet.zones, (zone) => regions.push(...(zone.regions ?? [])));
    for (const r of regions) {
      if (r.kind !== 'write' || r.cell === 'model') continue;
      const id = sheet.page + '.' + r.id;
      assert.match(id, /^\d{1,4}\.[\p{L}\p{N}][\p{L}\p{N}-]{0,40}$/u, file + ' 不能保存的写格编号 ' + id);
      assert.ok(!expected.has(id), file + ' 重复的写格编号 ' + id);
      expected.add(id);
    }
  }
  for (const { pages, sheets, zones } of lessons) {
    const cells = bookCellsOf(pages, sheets, zones.map(zonesKidPage)).filter(c => c.kind !== 'model');
    for (const { id, box: [l,t,r,b] } of cells) {
      const page = sheets.find(s => s.n === Number(id.split('.')[0]));
      assert.ok(page && 0 <= l && l < r && r <= 1000 && page.top <= t && t < b && b <= page.top + page.height,
        file + ' 写格越出原页 ' + id);
      const x = (l + r) / 2, y = (t + b) / 2;
      const hit = cells.find(({ box }) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]);
      assert.equal(hit?.id, id, file + ' 轻点格心误入其他格 ' + id);
      reached.add(id);
    }
  }
  assert.deepEqual(reached, expected, file + ' 孩子端作答格与安装包不符');
  return reached.size;
}

export async function checkInk(page, { root, base, engine, slug, region, pdfPage, title, answer }, out) {
  const stage = page.frameLocator('#st-frame'),
    pad = stage.locator('.bk-pad-grid'),
    btn = stage.locator('.bk-pad-btns .pri');
  const cellId = pdfPage + '.' + region.id;
  const ink = stage.locator('.bk-cells [data-cell="' + cellId + '"]');
  const paths = () => ink.evaluateAll((list) => list.map((p) => p.getAttribute('d')));
  const shot = (n) => page.screenshot({ path: join(out, slug + '-' + n + '.png') });
  const turns = [],
    errors = [],
    events = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400 && r.url().includes('/api/kid/')) errors.push(r.status() + ' ' + r.url());
  });
  page.on('websocket', (ws) => {
    ws.on('framereceived', ({ payload }) => {
      if (typeof payload === 'string') {
        const e = JSON.parse(payload);
        if (e.t === 'turn') turns.push(e);
      }
    });
    ws.on('framesent', ({ payload }) => {
      if (typeof payload === 'string') {
        const e = JSON.parse(payload);
        if (e.t === 'board' && e.body?.k === 'cell') events.push(e.body);
      }
    });
  });
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('kid-mic-ok', '1');
    MediaDevices.prototype.getUserMedia = async () => new MediaStream();
  });
  await page.goto(base);
  await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
  const [r] = await Promise.all([
    page.waitForResponse((r) => r.ok() && r.url().includes('/api/kid/textbook/lines?')),
    page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').tap(),
  ]);
  const { pages } = await r.json(),
    index = pages.findIndex((p) => p.n === pdfPage);
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  assert.equal(await page.locator('#st-ttl').textContent(), title);
  assert.ok(index >= 0, slug + ' 缺少目标页 ' + pdfPage);
  const aspect = pages[index].h / pages[index].w;
  // 画布下沿会裁去页脚，用 PDF 宽高比和实际画布宽度，独立换算作答格。
  const locate = () =>
    page.evaluate(
      ({ index, aspect, box }) => {
        const fr = document.querySelector('#st-frame'),
          f = fr.getBoundingClientRect();
        const canvases = [...fr.contentDocument.querySelectorAll('canvas.bk-page')].sort(
          (a, b) => parseFloat(a.style.top) - parseFloat(b.style.top),
        );
        const c = canvases[index].getBoundingClientRect();
        const xs = (x) => f.x + c.x + (c.width * x) / 1000,
          ys = (y) => f.y + c.y + (c.width * aspect * y) / 1000;
        const x = xs((box[0] + box[2]) / 2),
          y = ys((box[1] + box[3]) / 2);
        return {
          x,
          y,
          box: [xs(box[0]), ys(box[1]), xs(box[2]), ys(box[3])],
          visible: y > 80 && y < innerHeight - 50 && document.elementFromPoint(x, y) === fr,
        };
      },
      { index, aspect, box: region.box },
    );
  async function center() {
    for (let i = 0; i < 6; i++) {
      const p = await locate();
      if (p.visible) return p;
      await page.mouse.move(page.viewportSize().width * 0.55, 380);
      await page.mouse.wheel(0, p.y - page.viewportSize().height * 0.5);
      await page.waitForTimeout(260);
    }
    assert.fail('未能滚到作答区 ' + JSON.stringify(await locate()));
  }
  async function open() {
    const p = await center();
    await page.touchscreen.tap(p.x, p.y);
    await pad.waitFor();
    await page.waitForTimeout(120);
    const b = await pad.boundingBox(),
      v = page.viewportSize();
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width + 1 && b.y + b.height <= v.height + 1, JSON.stringify(b));
    return b;
  }
  const session = engine === 'chromium' ? await page.context().newCDPSession(page) : null;
  const pen = async (type, x, y) => {
    if (session)
      return session.send('Input.dispatchMouseEvent', {
        type,
        x,
        y,
        button: 'left',
        buttons: type === 'mouseReleased' ? 0 : 1,
        pointerType: 'pen',
        clickCount: 1,
      });
    if (type === 'mouseReleased') return page.mouse.up();
    await page.mouse.move(x, y);
    if (type === 'mousePressed') await page.mouse.down();
  };
  const letters = Array.from(answer, (c) => require('hanzi-writer-data/' + c + '.json').medians);
  const total = letters.flat().length;
  const close = async () => {
    if (await pad.isVisible()) await stage.locator('.bk-pad-x').tap();
    await pad.waitFor({ state: 'hidden' });
  };
  const b = await open();
  if (slug === '一上') assert.equal(await pad.locator('.cp-trace').textContent(), answer);
  if (slug === '五上') assert.ok(b.height >= 44, '造句书写区高度不足');
  console.log(slug, title, region.id, '格子', b.width, b.height, '计划笔数', total);
  const size = Math.min(b.width / letters.length, b.height) * 0.95;
  for (const [i, char] of letters.entries()) {
    const left = b.x + (b.width - letters.length * size) / 2 + i * size,
      top = b.y + (b.height - size) / 2;
    for (const stroke of char) {
      for (const [j, [x, y]] of stroke.entries())
        await pen(j ? 'mouseMoved' : 'mousePressed', left + (x * size) / 1024, top + ((900 - y) * size) / 1024);
      const [x, y] = stroke.at(-1);
      await pen('mouseReleased', left + (x * size) / 1024, top + ((900 - y) * size) / 1024);
    }
  }
  await page.waitForTimeout(120);
  await shot('写字卡');
  await btn.tap();
  await ink.first().waitFor({ state: 'attached' });
  await close();
  assert.equal(await ink.count(), total, '手写笔画丢失');
  const original = await paths();
  async function verify() {
    const { box } = await locate();
    const a = await ink.evaluateAll((list) =>
      list.map((p) => {
        const r = p.getBoundingClientRect();
        return [r.left, r.top, r.right, r.bottom];
      }),
    );
    const f = await page.locator('#st-frame').boundingBox();
    for (const [l, t, r, b] of a)
      assert.ok(
        l + f.x >= box[0] - 2 && t + f.y >= box[1] - 2 && r + f.x <= box[2] + 2 && b + f.y <= box[3] + 2,
        '笔迹未落在原页格内',
      );
    assert.deepEqual(await paths(), original);
    assert.equal(await stage.locator('.bk-cells [data-cell]').count(), total);
  }
  await verify();
  for (const [width, height] of [
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(420);
    await verify();
    await center();
    await shot(width === 768 ? '竖屏' : '横屏');
  }
  await page.locator('#st-go').tap();
  async function wait(fn) {
    for (let i = 0; i < 100; i++) {
      const v = fn();
      if (v) return v;
      await page.waitForTimeout(100);
    }
    assert.fail('未收到本机老师的回读');
  }
  const { date, job, thread } = await wait(() => turns[0]);
  const stem = join(root, 'conversations', 'chinese-tutor', date);
  const run = JSON.parse(readFileSync(stem + '.' + job + '.run.json', 'utf8'));
  assert.equal(run.boards.length, 1);
  const log = stem + '.' + thread + '.brain.jsonl';
  const history = await wait(
    () =>
      existsSync(log) &&
      readFileSync(log, 'utf8')
        .split('\n')
        .slice(0, -1)
        .map((l) => JSON.parse(l))
        .at(-1),
  );
  assert.ok(history.ok && history.model === 'fake-stream');
  assert.deepEqual(history.user.boards, run.boards);
  copyFileSync(join(root, run.boards[0]), join(out, slug + '-交给老师.jpg'));
  await verify();
  await open();
  assert.equal(await pad.locator(':scope > path').count(), total, '重新打开写字卡时笔画缺失');
  await stage.getByRole('button', { name: '擦', exact: true }).tap();
  await btn.tap();
  await ink.first().waitFor({ state: 'detached' });
  await shot('擦除');
  await wait(() => events.length >= 2);
  assert.deepEqual(
    events.map((e) => [e.id, e.strokes.length]),
    [
      [cellId, total],
      [cellId, 0],
    ],
  );
  assert.deepEqual(errors, []);
  return { strokes: total, pad: [b.width, b.height], rotated: true, returned: true, submitted: true, erased: true };
}
