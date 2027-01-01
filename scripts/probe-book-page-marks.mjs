/**
 * PLAYWRIGHT_CORE=<playwright-core 目录> node scripts/probe-book-page-marks.mjs <数学二上.pdf> [数学三上.pdf]
 * 第二个参数改为 --memory [--no-scroll] 时，在同一课内连续跑 3 × 50 轮，输出逐行 JSON。
 * 加 --paced 使每题至少 700 毫秒。--no-open 只滚动，配合 --no-scroll 测静置对照，均按同样节奏。
 * 短测可指定 --rounds=次数，另加 --brief-rest 只查两段各 10 秒。短测不代替完整长测。
 * --lean 省去诊断消息与旧卷面计数，--screen=781|782|813 用高 658 的视窗观察高清门槛，仍然检查像素预算。
 * 在临时家庭走真实课页、补卷和笔迹接口。单元包不含脚本正文，按当前题稿和槽位在本机供件。
 * 直接从原书末格进入整式、切题、转屏、重进，核对回显。可另验三上逐行自评。只写模拟笔迹，不提交批改。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildGuideUnit } from '../src/memory/textbook-guide-pack.ts';
import { lessonActivities } from '../src/memory/textbook-activities.ts';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';
import { previewLessonTools } from './_book-lesson-preview.mjs';
import { prepareSquares, writeLine } from './_book-squares.mjs';

const [, , pdf, third] = process.argv;
if (!pdf || !process.env.PLAYWRIGHT_CORE) throw Error('需要数学二上 PDF 和 PLAYWRIGHT_CORE');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const root = process.env.COTUTOR_GUIDES ?? fileURLToPath(new URL('../../cotutor-textbook-guides/', import.meta.url));
const memory = third === '--memory';
const wide = { width: 1024, height: 768 };
const { values: flags } = parseArgs({ args: memory ? process.argv.slice(4) : [], options: {
  'no-scroll': { type: 'boolean' }, 'no-open': { type: 'boolean' }, paced: { type: 'boolean' },
  'brief-rest': { type: 'boolean' }, lean: { type: 'boolean' }, screen: { type: 'string' },
  rounds: { type: 'string', default: '150' },
} });
const rounds = Number(flags.rounds);
assert.ok(Number.isInteger(rounds) && rounds >= 1 && rounds <= 150, '长测需要 1～150 轮');
assert.ok(flags.screen === undefined || ['781', '782', '813'].includes(flags.screen), '视窗宽度需为 781、782 或 813');
const viewport = flags.screen ? { width: Number(flags.screen), height: 658 } : { width: 744, height: 1047 };
await run(pdf, '二年级上册', 'multiplication-7-9', 75, ['75-1', '76-1.2', '85-1', '89-4'], multiplication);
if (third && !memory) await run(third, '三年级上册', 'mass', 38, ['38-2.2'], reflection);

async function run(file, volume, unit, mathPage, zones, inspect) {
  const source = createHash('sha256').update(await readFile(file)).digest('hex');
  const pack = await buildGuideUnit(resolve(root, 'books/小学/数学/人教版', volume, source, 'units', unit));
  const plans = lessonActivities(pack.content.pages, source);
  const mathTitle = pack.content.lessons.find(l => l.pages[0] <= plans[zones[0]].page && l.pages[1] >= plans[zones[0]].page).title;
  const service = await pageService(probeDir('cotutor-marks-'), { sandbox: true, mathTextbook: resolve(file), mathPage, mathTitle });
  let browser;
  try {
    const r = await fetch(service.base + '/api/parent/books/import', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(pack),
    });
    assert.equal(r.status, 200, await r.text());
    browser = await playwright.webkit.launch({ executablePath: process.env.WEBKIT_BIN });
    const screen = memory ? { viewport, deviceScaleFactor: 2 } : { viewport: wide };
    const page = await browser.newPage({ ...screen, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    page.setDefaultTimeout(20000);
    const delivery = { sourceBytes: 0, sources: 0 };
    await previewLessonTools(page, pack.content.pages, plans, delivery);
    await prepareSquares(page);
    await page.route('**/api/kid/home*', async route => {
      const home = await (await route.fetch()).json();
      // 功能验收下方逐条核对 HTTP 的视窗、窗图和翻课回执。逐师能力优先于旧版 ready，
      // 留着 live 会让消息改走实时连接。内存组保持原来的临时家庭配置，方便与基线比较。
      if (!memory) for (const t of home.tutors) if (t.capabilities) t.capabilities.live = false;
      await route.fulfill({ json: { ...home, ready: false } });
    });
    const errors = [], tools = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', req => {
      const url = new URL(req.url());
      if (url.pathname === '/api/kid/textbook/tool') tools.push(url.searchParams.get('id'));
    });
    const stage = page.frameLocator('#st-frame');
    const view = stage.locator('.bk-view');
    const settle = () => view.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const book = page.locator('#home:not([inert]) .pc.front[data-tutor="math-tutor"] .bt-tile[data-tile="textbook"]');
    async function enter() {
      const [received] = await Promise.all([
        page.waitForResponse(r => {
          const url = new URL(r.url());
          return url.pathname === '/api/kid/textbook/lines' && url.searchParams.get('summary') === '1';
        }),
        book.tap(),
      ]);
      const { pages, activities } = await received.json();
      for (const zone of zones) assert.deepEqual(activities[zone].marks, plans[zone].marks, zone);
      if (memory) await page.waitForFunction(() => document.querySelector('#st-frame')?.contentDocument
        ?.querySelector('.bk-board[data-phase="ready"] .bk-page-pencil[data-zone="76-1.2"]') != null);
      else await stage.locator('.bk-board[data-phase="ready"]').waitFor();

      return pages;
    }
    async function center(locator) {
      const { y, height } = await locator.boundingBox();
      await view.dispatchEvent('wheel', { deltaY: y + height / 2 - page.viewportSize().height / 2 });
      await settle();
    }
    await page.goto(service.base);
    await page.locator('#tabs .tab[data-tutor="math-tutor"]').evaluate(b => b.click());
    if (memory) {
      const { measureBook } = await import('./_book-memory.mjs');
      const open = !flags['no-open'], stepMs = !open || flags.paced ? 700 : 0;
      await measureBook({ playwright, page, enter, tools, errors, scroll: !flags['no-scroll'], open, stepMs, rounds,
        brief: !!flags['brief-rest'], lean: !!flags.lean, viewport, delivery, source, pack: pack.sha256 });
      return;
    }
    if (inspect === multiplication) {
      // 课页 PDF 首段尚未返回就退回首页，必须能重新打开同一册。
      const first = Promise.withResolvers();
      const pattern = '**/api/kid/textbook/pdf?*';
      const hold = route => {
        if (!route.request().frame().parentFrame()) return route.continue();
        first.resolve(route);
      };
      await page.route(pattern, hold);
      await book.tap();
      const route = await first.promise;
      // 退出后首页会重新取书架。等新书架落到页面上，避免在替换按钮时点中旧节点。
      const [home, leave] = await Promise.all([
        page.waitForResponse(r => new URL(r.url()).pathname === '/api/kid/home'),
        page.waitForResponse(r => new URL(r.url()).pathname === '/api/kid/leave'),
        page.locator('#st-x').tap(),
      ]);
      await page.locator('#st-frame').waitFor({ state: 'detached' });
      await route.abort('aborted');
      await page.unroute(pattern, hold);
      await Promise.all([home.finished(), leave.finished()]);
      await book.waitFor();
      assert.deepEqual(tools, []);
      console.log('WebKit 在 PDF 首段到达前退出，重进同册');
    }
    const pages = await enter();
    await inspect({ pack, plans, page, stage, view, center, enter, pages, settle, tools });
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await service.close();
  }
}

async function reflection({ stage, plans, center, tools }) {
  const zone = '38-2.2';
  const rows = stage.locator('.bk-reflection-row');
  await rows.first().waitFor({ state: 'attached' });
  assert.equal(await rows.count(), 6);
  assert.deepEqual(tools, []);
  const starts = plans[zone].marks.rows;
  assert.deepEqual(starts.map(r => r.start), [2, 4, 6, 8, 10, 12]);
  for (const [i, { label, start }] of starts.entries()) {
    const row = rows.nth(i);
    assert.equal(await row.getAttribute('aria-label'), label);
    await center(row);
    await row.tap();
    const guide = stage.locator('.bk-lesson-guide[data-zone="38-2.2"][data-start="' + start + '"]');
    await guide.locator('.bk-roll-current [data-instrument-art] > *').first().waitFor({ state: 'attached' });
    assert.equal(await row.isVisible(), false, '跟学时隐藏原页入口');
    await guide.locator('.bk-page-close').tap();
    await guide.waitFor({ state: 'detached' });
    await row.waitFor({ state: 'visible' });
    console.log('三上 38-2.2', label, '进入和收起通过', start);
  }
  assert.deepEqual([...new Set(tools)], [zone]);
}

async function multiplication({ pack, plans, page, stage, view, center, enter, pages, settle, tools }) {
  const pad = stage.locator('.bk-lesson-paper');
  const zoom = pad.locator('.bk-blank-zoom');
  const pencil = zone => stage.locator('.bk-page-pencil[data-zone="' + zone + '"]');
  const paths = loc => loc.locator('path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  async function close() {
    await pad.locator('.bk-page-close').tap();
    await pad.waitFor({ state: 'detached' });
  }
  async function rotate(size) {
    await page.setViewportSize(size);
    await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, size.width);
    await settle();
  }
  await stage.locator('.bk-page-number[data-zone="75-1"]').waitFor({ state: 'attached' });
  // 只在当前课页内记节点身份，不让首页或自动化进程持有这一批节点。
  const entries = stage.locator('.bk-page-number,.bk-page-pencil');
  const entryCount = await entries.evaluateAll(nodes => {
    window.originalEntries = new WeakSet(nodes);
    return nodes.length;
  });
  async function checkEntries(visible) {
    assert.equal(await entries.evaluateAll(nodes => nodes.filter(n => window.originalEntries.has(n)).length),
      entryCount, '开收卷、转屏和更新原笔都不应重建整课入口');
    assert.equal(await entries.count(), entryCount);
    assert.ok(await entries.evaluateAll((nodes, show) => nodes.every(pen => {
      if (!pen.getClientRects().length) return false;
      if (show) return getComputedStyle(pen).visibility === 'visible';
      const rect = pen.getBoundingClientRect();
      if (pen.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))) return false;
      pen.focus({ preventScroll: true });
      if (document.activeElement === pen) return false;
      return getComputedStyle(pen).visibility === 'hidden';
    }), visible), '原书入口保留布局，开卷时不可见、不可点、不可聚焦');
  }
  const plan = plans['75-1'], names = plan.groups.flat();
  const line = plan.marks.merge[0].map(i => names[i]);
  const cell = plan.page + '.' + line[0];
  const regions = pack.content.pages.find(p => p.page === plan.page).zones.find(q => q.id === '75-1').regions;
  const sheet = pages.find(p => p.n === plan.page);
  // 原图坐标按未裁页脚的 PDF 计算。
  function point(id) {
    return view.evaluate((_, { index, aspect, box }) => {
      const sheets = [...document.querySelectorAll('canvas.bk-page')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
      const frame = window.frameElement.getBoundingClientRect(), r = sheets[index].getBoundingClientRect();
      return { x: frame.x + r.x + r.width * (box[0] + box[2]) / 2000,
        y: frame.y + r.y + r.width * aspect * (box[1] + box[3]) / 2000 };
    }, { index: pages.indexOf(sheet), aspect: sheet.h / sheet.w, box: regions.find(r => r.id === id).box });
  }
  // 点击最后的积也应该进入第一格保存的整道算式。
  async function equation(id) {
    await view.dispatchEvent('wheel', { deltaY: (await point(id)).y - page.viewportSize().height / 2 });
    await settle();
    const { x, y } = await point(id);
    await page.touchscreen.tap(x, y);
    await zoom.waitFor();
    assert.equal(await zoom.getAttribute('data-cell'), cell);
    assert.equal(await zoom.getAttribute('data-size'), 'long');
  }
  assert.equal(plan.marks.merge.length, 11);
  assert.deepEqual(tools, []);
  await equation(line.at(-1));
  await writeLine(page, zoom, await zoom.boundingBox(), '8×3=24');
  const before = await paths(zoom);
  assert.ok(before.length);
  await close();
  const printed = stage.locator('.bk-cells path[data-cell="' + cell + '"]');
  await printed.first().waitFor({ state: 'attached' });
  const saved = await printed.evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  assert.equal(saved.length, before.length);
  const width = await printed.evaluateAll(ps => {
    const boxes = ps.map(p => p.getBoundingClientRect());
    return Math.max(...boxes.map(b => b.right)) - Math.min(...boxes.map(b => b.left));
  });
  const span = (await point(line.at(-1))).x - (await point(line[0])).x;
  assert.ok(span > 0 && width > span / 2, '整道算式不能挤在第一格里');
  console.log('75-1 整式末格落笔和原页回显通过');

  await center(pencil('76-1.2'));
  const keys = stage.locator('.bk-page-mark[data-cell^="81.76-"]');
  assert.deepEqual((await keys.allTextContents()).filter(Boolean), ['白键个', '黑键个']);
  await pencil('76-1.2').tap();
  await pad.locator('.bk-page-field').first().waitFor();
  await checkEntries(false);
  await rotate({ width: 768, height: 1024 });
  await rotate(wide);
  await close();
  await checkEntries(true);
  await equation(line[0]);
  assert.deepEqual(await paths(zoom), before);
  await close();
  console.log('76-1.2 原页标签、转屏及切题后重开 75-1 通过');

  await center(pencil('85-1'));
  const flowers = stage.locator('.bk-pond-flower');
  assert.equal(await flowers.count(), 3);
  assert.equal(await pencil('85-1').getAttribute('data-written'), 'false');
  await pencil('85-1').tap();
  await pad.locator('[data-leaf="0"]').tap();
  await pad.locator('[data-flower="2"]').tap();
  await close();
  const link = stage.locator('line[data-link^="90.85-"]');
  await link.waitFor({ state: 'attached' });
  assert.equal(await pencil('85-1').getAttribute('data-written'), 'true');
  await checkEntries(true);
  // 同一个格仍然只有一笔，改的是终点。复用原页时不能按格数或笔数判定笔迹相同。
  const endpoint = () => link.evaluate(node => [node.getAttribute('x2'), node.getAttribute('y2')]);
  const originalEnd = await endpoint();
  await pencil('85-1').tap();
  await pad.locator('[data-leaf="0"]').tap();
  await pad.locator('[data-flower="1"]').tap();
  await close();
  await settle();
  assert.equal(await link.count(), 1);
  const changedEnd = await endpoint();
  assert.notDeepEqual(changedEnd, originalEnd, '原页须显示改过的连线终点');
  await checkEntries(true);
  await center(pencil('89-4'));
  await pencil('89-4').tap();
  const board = pad.locator('.bk-cut-boards svg').first();
  await board.waitFor();
  const rect = await board.boundingBox();
  await page.mouse.move(rect.x + rect.width / 2, rect.y + 1);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height - 1, { steps: 10 });
  await page.mouse.up();
  await close();
  const cut = stage.locator('line[data-cut^="94.89-"]');
  await cut.waitFor({ state: 'attached' });
  assert.equal(await pencil('89-4').getAttribute('data-written'), 'true');
  await checkEntries(true);
  console.log('85-1 连线与 89-4 分割线原页回显通过');

  // 放大、缩回、再次放大。看得见的高清层须有图文，隐藏后只留下原有的底图。
  const sharp = stage.locator('canvas.bk-sharp');
  const baseSizes = () => stage.locator('canvas.bk-page').evaluateAll(pages => pages.map(cv => [cv.width, cv.height]));
  const base = await baseSizes();
  // 双击放大再缩回。记录每次宽度写入，防止动画中间额外画两张又立刻丢掉。
  await sharp.evaluate(cv => {
    const widths = [];
    const observer = new MutationObserver(records => {
      for (const record of records) widths.push(Number(record.oldValue));
    });
    observer.observe(cv, { attributes: true, attributeFilter: ['width'], attributeOldValue: true });
    window.finishZoom = () => { observer.disconnect(); delete window.finishZoom; return widths; };
  });
  const doubleTap = () => view.evaluate(v => {
    for (let i = 0; i < 2; i++) for (const phase of ['down', 'up']) {
      v.dispatchEvent(new PointerEvent('pointer' + phase, {
        bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, pointerId: 5,
        button: 0, buttons: phase === 'down' ? 1 : 0, clientX: innerWidth / 2, clientY: innerHeight / 2,
      }));
    }
  });
  await doubleTap();
  await page.waitForFunction(() => {
    const cv = document.querySelector('#st-frame').contentDocument.querySelector('canvas.bk-sharp');
    return cv.width && cv.style.display === 'block' && Math.abs(parseFloat(cv.style.width) - 500) < .01;
  });
  await doubleTap();
  await sharp.waitFor({ state: 'hidden' });
  assert.equal(await sharp.evaluate(cv => cv.width * cv.height), 0);
  assert.equal(await sharp.evaluate(() => window.finishZoom().filter(w => w > 0).length), 1);
  const enlarge = async () => {
    await page.setViewportSize({ width: 1536, height: 1050 });
    await sharp.waitFor({ state: 'visible' });
    assert.ok(await sharp.evaluate(cv => {
      const { data } = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
      return data.some((v, i) => i % 4 === 3 && v && data[i - 1] < 200);
    }), '高清层须保留原页图文');
  };
  await enlarge();
  await page.setViewportSize(wide);
  await sharp.waitFor({ state: 'hidden' });
  assert.deepEqual(await sharp.evaluate(cv => [cv.width, cv.height]), [0, 0]);
  assert.deepEqual(await baseSizes(), base);
  await enlarge();
  await checkEntries(true);
  console.log('高清层缩回归零，二次放大可见，原页尺寸与入口不变');
  // 往返缓存保留原画布。真正移除舞台时既要清空画布，也要卸载 React。
  // 保存离场前的画布引用，避免卸载后查询不到节点导致像素检查误通过。
  assert.ok(await view.evaluate(() => {
    const pages = [...document.querySelectorAll('canvas.bk-page,canvas.bk-sharp')];
    const pixels = () => pages.reduce((n, cv) => n + cv.width * cv.height, 0);
    const root = document.getElementById('root');
    const board = root.querySelector('.bk-board');
    const before = pixels();
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    window.addEventListener('pagehide', () => {
      parent.closedBook = { pixels: pixels(), children: root.childElementCount };
    }, { once: true });
    return before > 0 && pixels() === before && board && root.contains(board);
  }), '保留课页时不能清空原书');
  await page.locator('#st-x').tap();
  await page.locator('#stage.on').waitFor({ state: 'hidden' });
  assert.deepEqual(await page.evaluate(() => window.closedBook), { pixels: 0, children: 0 }, '退课要释放底图、高清层和组件');
  await page.setViewportSize(wide);
  tools.length = 0;
  await enter();
  await link.waitFor({ state: 'attached' });
  assert.deepEqual(await endpoint(), changedEnd, '重进课本须恢复新终点');
  await cut.waitFor({ state: 'attached' });
  assert.deepEqual(await printed.evaluateAll(ps => ps.map(p => p.getAttribute('d'))), saved);
  assert.deepEqual(tools, [], '重新铺页只靠标记和原笔回显');
  console.log('WebKit 重进课页原笔恢复，无脚本预取');

  // 先让入课异步消息走完。只挪窗时该传的视窗、预览、窗图都要到，父页无须把整课再交给舞台。
  await page.waitForTimeout(2000);
  await view.evaluate(() => {
    window.lessonEchoes = 0;
    window.addEventListener('message', e => { if (e.data?.type === 'lesson') window.lessonEchoes++; });
  });
  const report = (kind, matches = () => true) => page.waitForResponse(r => {
    if (new URL(r.url()).pathname !== '/api/kid/textbook/board') return false;
    const body = r.request().postDataJSON();
    return body?.k === kind && matches(body.box);
  });
  const target = pencil('85-1');
  const [move, preview, shot] = await Promise.all([
    report('view'),
    page.waitForResponse(r => r.request().method() === 'PUT' && new URL(r.url()).pathname.endsWith('/preview')),
    report('shot'),
    center(target),
  ]);
  assert.ok((await move.json()).saved && preview.ok() && shot.ok());
  const { base: pageId, box } = move.request().postDataJSON();
  const savedPage = preview.request().postDataJSON();
  assert.equal(savedPage.page, pageId);
  assert.equal(savedPage.pdfPage, plans['85-1'].page);
  assert.deepEqual(shot.request().postDataJSON().box, box);
  assert.equal(await view.evaluate(() => window.lessonEchoes), 0);
  const { y } = await target.boundingBox();
  await page.locator('#st-x').tap();
  await page.locator('#stage.on').waitFor({ state: 'hidden' });
  await enter();
  await target.waitFor({ state: 'attached' });
  await settle();
  assert.ok(Math.abs((await target.boundingBox()).y - y) < 2, '重进课页要回到停稳的视窗');
  console.log('WebKit 视窗、预览、窗图和定位恢复通过，单独挪窗没有整课回传');

  // 同一 iframe 翻课后仍是入课时注册的 ResizeObserver。转屏要报新课的窗，不能带着首课页号。
  const turn = page.locator('#st-next:visible, #st-prev:visible').first();
  const [newPage] = await Promise.all([
    page.waitForResponse(r => r.request().method() === 'PUT' && new URL(r.url()).pathname.endsWith('/preview')
      && r.request().postDataJSON().page !== pageId),
    turn.tap(),
  ]);
  const other = newPage.request().postDataJSON().page;
  assert.ok(other && other !== pageId);
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  // 横屏最后一张窗图的响应可能到得晚，只对照转到竖屏后发出的两份报告。
  const portrait = ([l, t, r, b]) => b - t > r - l;
  const [turned, picture] = await Promise.all([
    report('view', portrait), report('shot', portrait), rotate({ width: 768, height: 1024 }),
  ]);
  assert.ok((await turned.json()).saved && picture.ok());
  assert.equal(turned.request().postDataJSON().base, other);
  assert.equal(picture.request().postDataJSON().base, other);
  assert.deepEqual(turned.request().postDataJSON().box, picture.request().postDataJSON().box);
  console.log('WebKit 翻课后转屏视窗与窗图归属通过');
}
