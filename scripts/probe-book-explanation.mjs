#!/usr/bin/env node
/**
 * 用家庭原件在临时孩子端验教材讲解，配音连本机测试端点。走书架导入、数学课本、触屏点图和播放器。
 * PLAYWRIGHT_CORE=<装有 playwright-core 的目录> node scripts/probe-book-explanation.mjs --pdf <人教数学二上.pdf> [--browser webkit|chromium] [--out <截图库>]
 * --math-tools 验乘法分组、数轴正反跳、分杯子、分圆片和棋盘添层。
 * --mark 验日历、琴键、小鱼和积木、树和路段的原图圈数、分问续做和中途提问。
 * --garden 验第 74、77 页原图连线、逐瓣染色、切小问和示范中定格交图。传整册包还验第 85 页同商连线。
 * --array 验第 81、82 页圈行列、切换方向和小问、定格提问与交图。
 * --squares 验第 76 页三幅图的逐步引导、原题手写、批改与题号勋章。加 --ink-http 验不接通话的课本入口。
 * 所有 --squares 模式都验整题交卷图和认图收到的图片一致，传 --out 时按交卷顺序另存 JPEG 和对应的格位 JSON。
 * --squares --lesson-page 页码 验题目索引已收录的整页跟学与独立交卷。73～83 以外需 --pack 传整册讲稿，76 另用 --page76。
 * 第 1～9 页验读图填表、树叶点涂、分纽扣与圈车，转屏、重进后检查每一项选择。
 * 第 10～29 页验相同加数、乘法口诀、乘加乘减和生活题。用 --batch 可以从原格直接填写整张口诀表和乘法表。
 * 第 30～33、35～38、40、41、46～48 页验平均分、选图、算式与连线。只跟学的栏目转屏保留示范，操作题重进保留选择。
 * 第 43～45、99 页验分组、比较价格、仿写、按算式提问和自拟问题，第 100 页逐个点选自评入口。--batch 跳过可交卷题的跟学。
 * 第 49～54 页验方向牌、校园略图、导游路线、读图和逐项自评。第 50 页另验四处校园观察的普通书写与重进。
 * 第 55～67 页验图尺量长、比画长度、连点、画线、勾选和单位，实测数据在原书写入并重进。
 * 第 68～72 页验身体尺、按照片连线、读图写头长、逐行自评和三张实测记录表。
 * 第 75 页验题面滚动、末格避让、转屏、三八错一式、四八漏数轴和订正。加 --direct-75 从原书空格直接写，
 * Chromium 不加 --ink-http 时会先按住提问、松手立即交卷，检查没听过跟学也能播放第一句讲评。
 * 第 86～90 页加 --batch 跳过可交卷题的跟学，检查整张表、分割线、算式卡和开放提问。
 * 第 95、96 页验生活题、分类表、香包列式和配口诀。加 --batch 跳过跟学。
 * 第 98 页验小动物方位、两张车辆统计表、列式和自拟问题。
 * 第 97 页验符号、混合计算、拖尺量线段、读图和手写单位，--batch 只验独立答卷。
 * 第 91～94 页验复习栏目和回看。第 94 页加 --batch 另验大表漏填、右表另一种填法、除法换序和跨区订正。
 * 第 39、73、74、75、77、79 页加 --batch 从原书连续写多组，检查整题交卷图、漏填去补写、先交和跨行订正。
 * 第 78、80 页加 --batch 从原书直接作答，检查口诀和提问。棋图先交第二幅的乘法，再交余下十三个算式。
 * 开放题加 --batch 时，第 79 页先用同一算式回答不同问题，第 80 页两问都答 6，检查各自的「行」和「张」。
 * 第 42 页可加 --retry-42，第一列先交互相矛盾的商 3 和口诀「二」，再改商、补齐其余空。
 * --squares --page76 验同页另四题的跟做、漏填先交、改写、勋章和回读。加 --ink-http 只看课本，省略按住提问。
 * --ink 验第 76 页写入、退出重进的第一帧、翻课断线重取旧笔和点格等候。加 --ink-http 验只看课本时的慢网和重试。
 * --ride 验第 83 页两种换乘示范、孩子逐舱换车与集中候车、未分完时交图、定格追问和转屏。
 * 缺省和 --cut 使用作答区编号不同的临时夹具，验通用三图的点排、平移、切拼与交题，接着答追问和口头题。Chromium 可传 CHROME_BIN 指向本机浏览器。运行前先 pnpm run build:stage。
 */
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { genericGridPack, prepareSquares, probeSquares } from './_book-squares.mjs';
import { watchPapers } from './_book-hand-in.mjs';
import { lessonAnswers, probeLesson } from './_book-lessons.mjs';
import { paperAnswers, probeLessonPage } from './_book-lesson-page.mjs';
import { bindBookActivities } from '../src/schema/book-activity.ts';
import { lessonActivities } from '../src/memory/textbook-activities.ts';
import { lessonLayout } from '../src/schema/book-activity-source.ts';
import { pageAnswers, probePage76 } from './_book-page76.mjs';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { bookReadTexts, zoneBlocks } from '../src/chalk/kit/book.ts';
import { walkZones } from '../src/schema/zones.ts';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const file = opt('--pdf'), engine = opt('--browser') ?? 'webkit', out = opt('--out');
if (!file || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw new Error('需要 --pdf 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const squares = process.argv.includes('--squares');
const mathPage = Number(opt('--lesson-page')) || undefined;
const original = readFileSync(opt('--pack') ?? new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url), 'utf8');
const pack = squares ? original : genericGridPack(original);
const { pages: material, revision: packRevision, lessons } = JSON.parse(pack).content;
const activities = lessonActivities(material);
bindBookActivities(() => activities);
const plans = Object.values(activities);
const lessonPages = [...new Set(plans.map(p => p.page - 5))].filter(n => n !== 76).sort((a, b) => a - b);
const wholePage = plans.some(p => p.page - 5 === mathPage && lessonLayout(p));
if (opt('--lesson-page') && (!squares || !lessonPages.includes(mathPage))) throw new Error('--squares --lesson-page ' + lessonPages.join('|'));
if (process.argv.includes('--retry-42') && mathPage !== 42) throw new Error('--retry-42 需要和 --squares --lesson-page 42 一起用');
if (process.argv.includes('--direct-75') && mathPage !== 75) throw new Error('--direct-75 需要和 --squares --lesson-page 75 一起用');
const batchPages = lessonPages.filter(n => ![34, 42, 81, 82, 83].includes(n));
if (process.argv.includes('--batch') && !batchPages.includes(mathPage))
  throw new Error('--batch 需要和 --squares --lesson-page ' + batchPages.join('、') + ' 一起用');
const page76 = process.argv.includes('--page76');
if (page76 && !squares) throw new Error('--page76 需要和 --squares 一起用');
const mathTitle = lessons?.find(l => !l.parent && l.from <= mathPage && l.to >= mathPage)?.title;
if (mathPage && !material.some(p => p.page === mathPage + 5)) throw new Error('请通过 --pack 提供包含这一页的整册讲稿');
const questions = material.find(p => p.page === 81).zones[0].children;
const temp = probeDir('cotutor-probe-math-book-');
const transcript = squares ? '老师，我这一步怎么想' : process.argv.includes('--mark') ? '老师，我圈到哪里了'
  : process.argv.includes('--garden') ? '老师，这一朵也要数进去吗' : '老师，为什么要除以二';
const service = await pageService(temp, { sandbox: true, mathTextbook: resolve(file), transcript, audioMs: 180,
  mathPage, mathTitle, squareAnswers: wholePage ? paperAnswers(mathPage) : mathPage ? lessonAnswers(mathPage)
    : page76 ? pageAnswers.slice() : squares ? ['?', '31', '32', '32', '25'] : undefined });
let browser, checkImages, kidPage;
try {
  await probe();
} finally {
  // 交卷后重进会重新请求首页，等正在进行的本机请求完成再关页面。
  await kidPage?.unrouteAll({ behavior: 'wait' });
  await browser?.close();
  await service.close();
}
checkImages?.(service.squareImages);
async function probe() {
  const imported = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: pack });
  assert.equal(imported.status, 200, await imported.text());
  browser = await playwright[engine].launch(engine === 'chromium'
    ? { executablePath: process.env.CHROME_BIN, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--mute-audio', '--use-mock-keychain'] } : {});
  // 同一份原页模拟只有前两步的上版，核对两版并排、待复核和退出对照后停的步。
  const review = await browser.newPage();
  const interactive = squares && !mathPage && questions[2].explanation.follow;
  let reviewRewrite = false;
  await review.route('**/api/parent/books/guides?*', async route => {
    const response = await route.fetch();
    const model = await response.json();
    // 先确认试听接口没有讲评，再按审稿页的格式补入活动与讲评。
    if (interactive) walkZones(model.pages.find(p => p.page === 81).zones, z => {
      if (z.id !== '76-1.3') return;
      assert.equal(z.teacher, undefined);
      const { activity, feedback } = questions[2].teacher;
      z.teacher = { activity, feedback: { ...feedback, ...(reviewRewrite && { retry: '从另一边开始数。' }) } };
    });
    const previous = structuredClone(model.pages);
    walkZones(previous.find(p => p.page === 81).zones, z => {
      if (z.id !== '76-1.3') return;
      const method = z.explanation.methods.find(m => m.id === '配十');
      method.steps = method.steps.slice(0, 2);
      method.steps[1] = { ...method.steps[1], say: '旧版第二步。', caption: '旧版第二步。' };
      if (interactive) {
        z.explanation.follow.entries[0].cues[0] = '上版第一句。';
        z.teacher.feedback.retry = '上版再试提示。';
      }
    });
    await route.fulfill({ json: { ...model, family: false, previous } });
  });
  const at = new URLSearchParams({ file: basename(file), lesson: '7～9的乘法口诀@78', page: '81', zone: '76-1.3', method: '配十', step: '2' });
  await review.goto(service.base + '/parent/book-guides?' + at);
  const second = review.locator('.bk-guide[data-zone="76-1.3"][data-method="配十"][data-step="1"]');
  await second.waitFor();
  const compare = review.getByRole('button', { name: '对照上版' });
  await compare.click();
  assert.equal(await review.locator('.side.before .cap-line').innerText(), '旧版第二步。');
  assert.notEqual(await review.locator('.side.now .cap-line').innerText(), '旧版第二步。');
  assert.match(await review.locator('.steps .step.cur .say del').first().innerText(), /旧版第二步/);
  assert.match(await review.locator('.steps .step[data-step="1"] .tags').innerText(), /待复核/);
  assert.match(await review.locator('.rail .change').first().innerText(), /待复核/);
  if (interactive) {
    const panel = review.locator('.guide-interaction');
    const checked = panel.getByRole('checkbox', { name: '已核对交卷讲评' });
    assert.equal(await panel.getByRole('checkbox').count(), 2, '只改一处跟学分句和交卷讲评');
    assert.deepEqual(await panel.locator('del').allTextContents(), ['上版再试提示。', '上版第一句。']);
    assert.deepEqual(await panel.locator('ins').allTextContents(), [questions[2].teacher.feedback.retry, interactive.entries[0].cues[0]]);
    await checked.check();
    assert.match(await review.locator('.rail .change').first().innerText(), /已核 1/);
    for (reviewRewrite of [false, true]) {
      await review.reload();
      await compare.click();
      assert.equal(await checked.isChecked(), !reviewRewrite, '重载保留勾选，原地改稿须重新核对');
    }
  }
  await review.locator('.steps .step[data-step="2"]').click();
  assert.equal(await review.locator('.side.before .cap-line').innerText(), '上版没有第 3 步');
  assert.equal(await review.getByRole('button', { name: '先上版再本次' }).isDisabled(), true);
  await compare.click();
  await review.locator('.bk-guide[data-zone="76-1.3"][data-method="配十"][data-step="2"]').waitFor();
  // 第 5 版及更早的整题没有标记，仍可以用 --pack 验证孩子端兼容性。
  if (process.argv.includes('--cut') && questions[2].explanation.methods[0].steps[0].grid?.tool) {
    at.set('method', '切拼');
    at.set('step', '1');
    await review.goto(service.base + '/parent/book-guides?' + at);
    await review.locator('.bk-guide[data-zone="76-1.3"][data-method="切拼"]').waitFor();
    const labels = await review.locator('.steps .step .acts').allTextContents();
    assert.deepEqual(labels.flatMap(line => line.match(/动手「[^」]+」/gu) ?? []), ['动手「数一数」', '动手「移一移」', '动手「拼一拼」']);
  }
  await review.close();
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  kidPage = page;
  if (squares) {
    checkImages = watchPapers(page, engine, out);
    await prepareSquares(page);
  } else {
    // 旧讲稿探针按没有独立批改的入口走，真实讲稿与题图保持不变。
    await page.route('**/api/kid/textbook/lines?*', async route => {
      const model = await (await route.fetch()).json();
      await route.fulfill({ json: { ...model, practiceZones: [] } });
    });
  }
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('kid-mic-ok', '1');
    let mic;
    const wakeMic = () => { mic ??= new AudioContext(); mic.resume().catch(() => {}); };
    document.addEventListener('pointerdown', wakeMic, true);
    document.addEventListener('touchend', wakeMic, true);
    MediaDevices.prototype.getUserMedia = async () => {
      wakeMic();
      const ac = mic, osc = ac.createOscillator(), dst = ac.createMediaStreamDestination();
      osc.connect(dst); osc.start(); ac.resume().catch(() => {}); return dst.stream;
    };
    window.guideTurns = []; window.guideTrace = []; window.guideBytes = 0;
    window.WebSocket = class extends WebSocket {
      send(data) {
        if (typeof data !== 'string') window.guideBytes += data.byteLength || 0;
        else {
          const m = JSON.parse(data);
          if (m.t === 'board' && m.body?.k === 'guided') window.guideTrace.push(['guided', m.body.key, m.body.help, !!m.body.done, m.body.method]);
          if (m.t === 'hold' || m.t === 'release') window.guideTrace.push([m.t, m.body?.guide?.step, Boolean(m.body?.image)]);
        }
        super.send(data);
      }
      constructor(...args) {
        super(...args);
        this.addEventListener('message', e => {
          if (typeof e.data === 'string') {
            const m = JSON.parse(e.data);
            if (m.t === 'turn') window.guideTurns.push(m);
            if (m.t === 'read') window.guideTrace.push(['read', m.text]);
            if (['turn','err','ready','kid','holdDropped','end'].includes(m.t)) window.guideTrace.push([m.t, m.error ?? m.why]);
          }
        });
      }
    };
  });
  const failures = [], heard = new Set();
  let voiceUrl, linesUrl;
  page.on('pageerror', e => failures.push(e.message));
  page.on('response', r => {
    const url = new URL(r.url());
    if (r.ok() && url.searchParams.has('guide')) { heard.add(url.searchParams.get('guide')); voiceUrl ??= url; }
    if (r.ok() && url.pathname === '/api/kid/textbook/lines') linesUrl ??= url;
  });
  const stage = page.frameLocator('#st-frame'), guide = stage.locator('.bk-guide');
  async function shot(label) {
    if (!out) return;
    mkdirSync(out, { recursive: true });
    await page.screenshot({ path: join(out, engine + '-' + label + '.png') });
  }
  async function submitDraft(label, suggestion) {
    const count = await page.evaluate(() => window.guideTurns.length);
    await page.locator('#st-go').tap({ timeout: 5000 });
    await page.waitForFunction(n => window.guideTurns.length > n, count, { timeout: 12000 });
    const turn = await page.evaluate(() => window.guideTurns.at(-1));
    const root = join(temp, 'service', '.sandbox', 'ws');
    const run = JSON.parse(readFileSync(join(root, 'conversations', 'math-tutor', turn.date + '.' + turn.job + '.run.json'), 'utf8'));
    assert.match(run.prompt, /孩子选中 PDF 第81张.*右图.*(在草稿上动过笔|改动过草稿)/u);
    assert.ok(run.prompt.includes('本轮第一张附图是选中的题目和孩子的草稿') && run.prompt.includes('本小问备课核对'), run.prompt.slice(-2800));
    if (suggestion === '.bk-explain') assert.ok(run.prompt.includes('本次只播放提示') && run.prompt.includes('这个小问已播完提示') && run.prompt.includes('的完整备课讲稿'));
    if (!suggestion) assert.ok(run.prompt.includes('的完整备课讲稿') && run.prompt.includes('切拼'));
    assert.equal(run.boards.length, 1);
    const image = join(root, run.boards[0]);
    if (out) copyFileSync(image, join(out, engine + '-' + label + '.jpg'));
    if (suggestion) {
      await stage.locator(suggestion + '[data-suggested]').waitFor({ timeout: 12000 }).catch(async e => {
        await shot('未显示建议');
        throw new Error(label + ' ' + JSON.stringify(await page.evaluate(() => window.guideTrace)) + '\n' + run.prompt.slice(-1600), { cause: e });
      });
      assert.equal(await stage.locator('[data-suggested]').count(), 1);
    } else {
      await page.waitForFunction(() => window.guideTrace.some(([t, s]) => t === 'read' && s.includes('方格一样多')), null, { timeout: 10000 });
      assert.equal(await stage.locator('[data-suggested]').count(), 0);
    }
    assert.equal(await guide.count(), 0, '老师说完不自动播放');
    if (out) await page.waitForTimeout(350); // 字幕淡入完成再截图。
    await shot(label);
    return image;
  }
  async function speak(label) {
    const count = await page.evaluate(() => window.guideTurns.length);
    const button = await page.locator('#cv-hold').boundingBox();
    await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2);
    const before = await page.evaluate(() => window.guideBytes);
    await page.mouse.down();
    let tiles;
    try {
      await page.waitForFunction(n => window.guideBytes >= n + 19200, before, { timeout: 9000 });
      if (squares && label === '累计停顿') {
        const held = stage.locator('.bk-square-lesson[data-paused="true"][data-phase="count"][data-row="2"]');
        await held.waitFor({ timeout: 1500 });
        await page.waitForTimeout(1100);
        assert.equal(await held.count(), 1, '按住提问时累计数不往下走');
      }
      tiles = await stage.locator('.bk-view').evaluate(view => {
        const r = view.getBoundingClientRect();
        const moving = [...view.querySelectorAll('.bk-guide [data-cut-piece] [data-tile] > rect:first-child')];
        return [...view.querySelectorAll('.bk-guide [data-tile]')].map(tile => {
          const area = tile.getBoundingClientRect();
          const cx = area.x + area.width / 2, cy = area.y + area.height / 2;
          // 旋转到一半时，浮起的金色小格可能盖住原格中心。按屏上最上面那层验色。
          const rect = tile.querySelector('rect');
          const center = new DOMPoint(rect.x.baseVal.value + .5, rect.y.baseVal.value + .5).matrixTransform(rect.getCTM());
          const covered = tile.children.length === 1 && moving.some(cell => {
            const pt = center.matrixTransform(cell.getCTM().inverse());
            return Math.abs(pt.x - cell.x.baseVal.value - .5) <= .56 && Math.abs(pt.y - cell.y.baseVal.value - .5) <= .56;
          });
          return { x: (cx - r.x) / r.width, y: (cy - r.y) / r.height, lit: tile.children.length > 1, covered };
        }).filter(({x,y,covered}) => !covered && x > 0 && x < 1 && y > 0 && y < 1);
      });
    } finally { await page.mouse.up(); }
    await page.waitForFunction(n => window.guideTurns.length > n, count, { timeout: 15000 }).catch(async e => {
      throw new Error(label + ' ' + JSON.stringify(await page.evaluate(() => ({ events: window.guideTrace, bytes: window.guideBytes, voice: document.querySelector('#cv-hold').dataset.voice }))), { cause: e });
    });
    const turn = await page.evaluate(() => window.guideTurns.at(-1));
    const root = join(temp, 'service', '.sandbox', 'ws');
    const run = JSON.parse(readFileSync(join(root, 'conversations', 'math-tutor', turn.date + '.' + turn.job + '.run.json'), 'utf8'));
    if (squares && run.boards?.length) {
      const image = join(root, run.boards[0]);
      if (out) copyFileSync(image, join(out, engine + '-' + label + '提问.jpg'));
      if (label === '左图') {
        // 纸面裁过页脚，按裁后高度换算会丢掉末排。核对四排格心和下方尚未交的原笔。
        const ok = await page.evaluate(async data => {
          const img = new Image();
          img.src = 'data:image/jpeg;base64,' + data;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.width; c.height = img.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          const h = c.height - 200;
          const rows = [0,1,2,3].every(i => {
            const [r, g, b] = ctx.getImageData(280, Math.round(20 + (h - 40) * (i + .5) / 4), 1, 1).data;
            return b > 190 && g > 165 && b - r > 25;
          });
          const ink = ctx.getImageData(0, h, c.width, 200).data.some((v, i) => !(i % 4) && v < 80);
          return rows && ink;
        }, readFileSync(image).toString('base64'));
        assert.ok(ok, '追问附图须包含完整四排和当前写字格的原笔');
      }
    }
    return { run, root, tiles };
  }
  async function ask(label, closed = false, cutGrid = true) {
    const { run, root, tiles } = await speak(label);
    assert.ok(run.prompt.includes(closed ? '本轮第一张附图是选中的题目和孩子的草稿' : '本轮第一张附图是提问时书上的定格画面。'), run.prompt);
    const image = join(root, run.boards[0]);
    const jpeg = readFileSync(image);
    assert.equal(jpeg.readUInt16BE(0), 0xffd8);
    if (process.argv.includes('--ride')) {
      // 定格图由 SVG 和原页合成。正文与线段图仍在时，单验 JPEG 能解码查不出丢了换乘图。
      const box = await guide.locator('.bk-guide-ride').evaluate(el => {
        const r = el.getBoundingClientRect(), v = el.closest('.bk-view').getBoundingClientRect();
        return [(r.x - v.x) / v.width, (r.y - v.y) / v.height, r.width / v.width, r.height / v.height];
      });
      const colors = await page.evaluate(async ({ data, box: [x, y, w, h] }) => {
        const img = new Image(); img.src = 'data:image/jpeg;base64,' + data; await img.decode();
        const canvas = document.createElement('canvas'); canvas.width = 220; canvas.height = 140;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, x * img.width, y * img.height, w * img.width, h * img.height, 0, 0, 220, 140);
        const pixels = ctx.getImageData(0, 0, 220, 140).data;
        let cabins = 0, cars = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
          if (i < pixels.length / 2 && b > r + 80 && b > g + 25) cabins++;
          if (i > pixels.length / 2 && r > 200 && g > 120 && g > b + 65) cars++;
        }
        return { cabins, cars };
      }, { data: jpeg.toString('base64'), box });
      assert.ok(colors.cabins > 100 && colors.cars > 100, '定格图保留蓝舱和黄色车身 ' + JSON.stringify(colors));
    }
    if (out) { mkdirSync(out, { recursive: true }); copyFileSync(image, join(out, engine + '-' + label + '.jpg')); }
    if (closed) assert.ok(jpeg.equals(readFileSync(beforeScroll)), '题干滚出屏幕后，整道题和草稿应与滚动前一致');
    if (!closed && cutGrid) {
      // 检查真正交给老师的像素。原页是蓝格，这些随旋转移动的格心在附图里应当是金色。
      assert.ok(tiles.length >= 16 && tiles.filter(t => !t.lit).length >= 6, '金色切块和未被遮住的原格都要看得见');
      const colors = await page.evaluate(async ({ data, tiles }) => {
        const img = new Image(); img.src = 'data:image/jpeg;base64,' + data; await img.decode();
        const canvas = document.createElement('canvas'); canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0);
        return tiles.map(({x,y}) => {
          const [r,g,b] = ctx.getImageData(Math.floor(x * canvas.width), Math.floor(y * canvas.height), 1, 1).data;
          return r > b + 14 && g > b + 10 ? '亮' : b > r + 20 && g > r + 10 ? '原格' : '其他';
        });
      }, { data: jpeg.toString('base64'), tiles });
      assert.ok(tiles.every((tile, i) => !tile.lit || colors[i] === '亮'), label + '附图要保留书上每一格的高亮与位置');
      assert.ok(colors.filter(c => c === '原格').length >= tiles.filter(t => !t.lit).length * .8, label + '附图要保留 PDF 原格的颜色 ' + colors.join(','));
    }
    return run.prompt;
  }
  const inkHttp = process.argv.includes('--ink-http');
  if (inkHttp) await page.route('**/api/kid/home*', async route => {
    const home = await (await route.fetch()).json();
    await route.fulfill({ json: { ...home, ready: false } });
  });
  await page.goto(service.base);
  const tile = '.pc.front[data-tutor="math-tutor"] .bt-tile[data-tile="textbook"]';
  await page.locator('#tabs .tab[data-tutor="math-tutor"]').evaluate(b => b.click());
  await page.waitForFunction(selector => {
    const el = document.querySelector(selector), r = el?.getBoundingClientRect();
    return r && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }, tile);
  const materialSent = Promise.withResolvers(), allowMaterial = Promise.withResolvers();
  await page.route('**/api/kid/textbook/lines?*', async route => {
    const response = await route.fetch();
    assert.ok(response.ok());
    const model = await response.json();
    materialSent.resolve(model);
    await allowMaterial.promise;
    await route.fulfill(squares ? { response } : { json: { ...model, practiceZones: [] } });
  }, { times: 1 });
  await page.locator(tile).tap();
  const { pages } = await materialSent.promise;
  let index = pages.findIndex(p => p.n === (mathPage ? mathPage + 5 : 81));
  assert.ok(index >= 0);
  let aspect = pages[index].h / pages[index].w;
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();

  // 用 PDF 整页的长宽投点，舞台的底图已裁掉页脚；纸张顺序按书上的位置。
  async function fold() {
    const fold = stage.locator('.bk-fold');
    if (await fold.isVisible()) { await fold.tap(); await fold.waitFor({ state: 'detached' }); }
  }
  async function bookPoint(box) {
    if (await guide.isVisible()) {
      await page.locator('#st-guide-close').tap();
      await guide.waitFor({ state: 'detached' });
    }
    await fold();
    const point = () => page.evaluate(({ index, aspect, box }) => {
      const frame = document.querySelector('#st-frame'), offset = frame.getBoundingClientRect();
      const sheets = [...frame.contentDocument.querySelectorAll('canvas.bk-page')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
      const r = sheets[index].getBoundingClientRect();
      const x = offset.x + r.x + r.width * (box[0] + box[2]) / 2000;
      const y = offset.y + r.y + r.width * aspect * (box[1] + box[3]) / 2000;
      return { x, y, onPaper: document.elementFromPoint(x, y) === frame };
    }, { index, aspect, box });
    let pos = await point();
    const height = page.viewportSize().height;
    // iPad mini 竖屏时左边的说话键能盖住题号；把原题滚到手指点得到的地方。
    for (let attempt = 0; attempt < 5 && (!pos.onPaper || pos.y < 95 || pos.y > height - 85); attempt++) {
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: pos.y - height * .3 });
      pos = await point();
    }
    assert.ok(pos.onPaper, '手指能点到这道原题');
    return pos;
  }
  async function tapBox(box, explain = true) {
    const pos = await bookPoint(box);
    await page.touchscreen.tap(pos.x, pos.y);
    if (explain) {
      await stage.locator('.bk-grid-options, .bk-explain').first().waitFor({ timeout: 6000 });
      if (await stage.locator('.bk-grid-options').isVisible()) await stage.locator('.bk-grid-options').tap();
      await stage.locator('.bk-explain').tap({ timeout: 6000 });
    }
  }
  if (mathPage) {
    allowMaterial.resolve();
    try {
      const run = wholePage ? probeLessonPage : probeLesson;
      return await run({ page, stage, shot, engine, tile, mathPage, tapBox, bookPoint, dragGrid, failures,
        speak: inkHttp ? undefined : speak, sheet: material.find(p => p.page === mathPage + 5) });
    } catch (error) {
      await shot('失败');
      console.error(failures);
      throw error;
    }
  }
  const cellBox = questions[0].regions.find(r => r.id === '76-格20').box;
  const pad = stage.locator('.bk-pad-grid'), ink = stage.locator('.bk-cells [data-cell="81.76-格20"]');
  async function writeAnswer() {
    await pad.waitFor();
    const r = await pad.boundingBox();
    await page.mouse.move(r.x + .4 * r.width, r.y + .3 * r.height);
    await page.mouse.down();
    await page.mouse.move(r.x + .6 * r.width, r.y + .7 * r.height, { steps: 4 });
    await page.mouse.up();
    await stage.locator('.bk-pad-btns .pri').tap();
    await ink.waitFor({ state: 'attached' });
    return ink.getAttribute('d');
  }
  if (!squares && (process.argv.includes('--ink') || inkHttp)) {
    let saves = 0;
    if (inkHttp) await page.route('**/api/kid/textbook/board?*', async route => {
      const body = route.request().postDataJSON();
      if (body?.k !== 'cell') return route.continue();
      if (++saves === 1) return route.fulfill({ status: 503, json: {} });
      await page.waitForTimeout(700); // 孩子已返回首页，又点了同一本书。
      await route.continue();
    });
    await tapBox(cellBox, false);
    allowMaterial.resolve();
    const stroke = await writeAnswer();
    assert.ok(stroke);
    await page.locator('#st-x').tap();
    await page.locator('#stage.on').waitFor({ state: 'hidden' });
    // 从新舞台刚能操作的那一帧取笔迹，不能等到整课的 PDF 都铺好才查。
    await page.evaluate(index => {
      const first = () => {
        const board = document.querySelector('#st-frame')?.contentDocument?.querySelector('.bk-board[data-phase="ready"]');
        if (!board) return requestAnimationFrame(first);
        const pages = [...board.querySelectorAll('canvas.bk-page')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
        window.firstCellPaper = pages[index].width > 300 && getComputedStyle(pages[index]).visibility === 'visible';
        window.firstCellInk = board.querySelector('.bk-cells [data-cell="81.76-格20"]')?.getAttribute('d') ?? null;
      };
      requestAnimationFrame(first);
    }, index);
    await page.route('**/api/kid/textbook/lines?*', route => route.fulfill({ status: 503, json: {} }), { times: 1 });
    await page.locator(tile).tap();
    await page.waitForFunction(() => window.firstCellInk !== undefined, null, { timeout: 7000 }).catch(async e => {
      await shot('重进课本未就绪');
      throw new Error('重进课本未就绪 ' + failures.join(' '), { cause: e });
    });
    assert.equal(await page.evaluate(() => window.firstCellInk), stroke, '重进课本时首帧就有原来的字');
    if (inkHttp) assert.equal(saves, 2, '写字格临时失败只补投一次，落盘后再进门');
    assert.ok(await page.evaluate(() => window.firstCellPaper), '不能先在白纸上孤零零地出现笔画');
    await shot('重进课本');
    await page.setViewportSize({ width: 768, height: 1024 });
    await tapBox(cellBox, false);
    await pad.waitFor();
    const original = await pad.locator(':scope > path').last().getAttribute('d');
    await stage.locator('.bk-pad-x').tap();
    await page.setViewportSize({ width: 1024, height: 768 });

    const title = await page.locator('#st-ttl').textContent();
    await page.locator('#st-next').tap();
    await page.waitForFunction(t => document.querySelector('#st-ttl').textContent !== t, title);
    await ink.waitFor({ state: 'detached' });
    // 翻回来第一次临时失败；第二次先扣住原答案，在这个空当点同一个格。
    const release = Promise.withResolvers();
    let attempts = 0;
    await page.route('**/api/kid/textbook/ink?*', async route => {
      if (++attempts === 1) return route.fulfill({ status: 503, json: {} });
      const response = await route.fetch();
      await release.promise;
      await route.fulfill({ response });
    });
    const retried = page.waitForRequest(r => r.url().includes('/api/kid/textbook/ink?') && attempts === 1, { timeout: 6000 });
    await page.locator('#st-prev').tap();
    await retried;
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    await tapBox(cellBox, false);
    await page.waitForTimeout(400); // 越过轻点等待双击的 280 ms，确保真的处理了这一下。
    assert.equal(await pad.count(), 0, '不能用空写字板盖掉没取到的答案');
    release.resolve();
    await pad.waitFor();
    assert.equal(await pad.locator(':scope > path').last().getAttribute('d'), original, '旧笔到达后应打开刚才点的格，保留原笔画');
    assert.equal(await ink.getAttribute('d'), stroke);
    assert.deepEqual(failures, []);
    console.log(engine, '第 76 页写字格，放好、重进首帧、转屏、翻课重取和等候点格通过');
    return;
  }
  const shape = questions[2], methods = shape.explanation.methods;
  if (squares) {
    const run = page76 ? probePage76 : probeSquares;
    return run({ speak: inkHttp ? undefined : speak, page, stage, questions, shape, tapBox, allowMaterial, dragGrid, shot, tile, failures, engine });
  }
  const start = methods[0].steps.findIndex(s => s.hit === '右图');
  const voice = page.waitForResponse(r => /\/api\/kid\/reading\/[^/]+\.mp3$/.test(new URL(r.url()).pathname) && r.ok());
  // 其他探针分支可以在第一次点播前关页，不让关页的异常覆盖先前的断言。
  void voice.catch(() => {});
  // iPad 上首屏原题比整课的点播数据先出现。只点这一次，数据到齐应从孩子点的右图开始。
  await tapBox(shape.explanation.grids.右图.box, false);
  await page.waitForTimeout(400);
  assert.equal(await guide.count(), 0);
  allowMaterial.resolve();
  await stage.locator('.bk-grid-options').waitFor({ timeout: 6000 });
  await stage.locator('.bk-strip-bg').waitFor();
  assert.equal(await guide.count(), 0);
  assert.equal(heard.size, 0);
  await shot('先动笔');
  assert.equal(await page.locator('#cv-hold.ghost').count(), 1);
  async function submitTool(label) {
    const count = await page.evaluate(() => window.guideTurns.length);
    await page.locator('#st-go').tap({ timeout: 5000 });
    await page.waitForFunction(n => window.guideTurns.length > n, count, { timeout: 12000 });
    const turn = await page.evaluate(() => window.guideTurns.at(-1));
    const root = join(temp, 'service', '.sandbox', 'ws');
    const run = JSON.parse(readFileSync(join(root, 'conversations', 'math-tutor', turn.date + '.' + turn.job + '.run.json'), 'utf8'));
    assert.equal(run.boards.length, 1);
    const image = join(root, run.boards[0]);
    if (out) copyFileSync(image, join(out, engine + '-' + label + '.jpg'));
    return { run, image };
  }
  async function dragGrid(x, y, dx, dy) {
    if (engine === 'chromium') {
      const touch = await page.context().newCDPSession(page);
      try {
        for (let i = 0; i <= 6; i++) await touch.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [{ x: x + dx * i / 6, y: y + dy * i / 6 }],
        });
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } finally { await touch.detach(); }
      return;
    }
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 6 });
    await page.mouse.up();
  }
  if (['--math-tools', '--ride', '--array', '--garden', '--mark'].some(flag => process.argv.includes(flag))) {
    const button = name => stage.locator('.bk-cut-' + name);
    const move = name => stage.locator('.bk-math-' + name).tap({ timeout: 5000 });
    const pile = i => stage.locator('.bk-math-pile[data-pile="' + i + '"]');
    const state = (attr, value) => stage.locator('.bk-cut-grid[data-' + attr + '="' + value + '"]').waitFor({ timeout: 5000 });
    const panel = button('panel');
    let key, questionBox;
    async function open(id, i, label) {
      if (await panel.isVisible()) {
        await button('close').tap();
        await panel.waitFor({ state: 'detached' });
      }
      const n = Number(id.split('-')[0]) + 5;
      index = pages.findIndex(p => p.n === n);
      assert.ok(index >= 0);
      aspect = pages[index].h / pages[index].w;
      let script;
      walkZones(material.find(p => p.page === n).zones, z => {
        if (z.id === id) { script = z.explanation; questionBox = z.box; }
      });
      const hit = script.methods[0].steps[i].hit;
      key = n + '.' + id + '/' + i;
      await tapBox(hit ? script.targets[hit][0] : script.targets[script.methods[0].steps[i].light[0]][0], false);
      await button('open').waitFor({ timeout: 6000 });
      assert.equal(await button('open').innerText(), label, key);
      await button('open').tap();
      await panel.waitFor({ timeout: 5000 });
    }
    async function play(help, selector, label, count = 1) {
      await button(help === 'hint' ? 'hint' : 'demo').tap();
      await page.waitForFunction(([key, help]) => window.guideTrace.some(([t, k, h, done]) =>
        t === 'guided' && k === key && h === help && done), [key, help], { timeout: 18000 });
      const shown = guide.locator(selector);
      await shown.nth(count - 1).waitFor({ state: 'attached', timeout: 5000 });
      assert.equal(await shown.count(), count, label);
      if (selector.startsWith('.bk-guide-groups')) {
        assert.ok(await shown.first().evaluate(el => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight - 97;
        }), '题下点阵在字幕上方');
      }
      assert.equal(await page.locator('#st-choice').isVisible(), false, '重听气泡不遮示范最后一帧');
      if (label) await shot(label);
      await page.locator('#st-guide-close').tap();
      await panel.waitFor({ timeout: 6000 });
    }
    async function submit(label, pattern, compare) {
      const { run, image } = await submitTool(label);
      const text = run.prompt.match(pattern)?.[0];
      assert.ok(text, label + ' ' + run.prompt.slice(-2100));
      const focus = compare && run.prompt.match(compare)?.[0];
      if (compare) assert.ok(focus, label + ' 备课缺少动手对照 ' + run.prompt.slice(-1800));
      if (out) writeFileSync(join(out, engine + '-' + label + '过程.txt'), [text, focus].filter(Boolean).join('\n') + '\n');
      return image;
    }
    const panelShot = label => out && panel.screenshot({ path: join(out, engine + '-' + label + '.png') });
    async function resize(viewport) {
      await page.setViewportSize(viewport);
      // 等舞台所在的 iframe 也换完方向，再用新坐标取景和触摸。
      await panel.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    }
    // 交题时原页缩放到整道题的宽度。直接在老师收到的 JPEG 上取色，防止文字记录还在、原图却丢了笔迹。
    async function samples(image, points) {
      return page.evaluate(async ({ data, points, box: [l, t, r], aspect }) => {
        const img = new Image(); img.src = 'data:image/jpeg;base64,' + data; await img.decode();
        const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height;
        const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0);
        const k = canvas.width / (r - l + 32);
        return points.map(([x, y]) => Array.from(ctx.getImageData(Math.round((x - l + 16) * k),
          Math.round(((y - t) * aspect + 16) * k), 1, 1).data));
      }, { data: readFileSync(image).toString('base64'), points, box: questionBox, aspect });
    }
    async function mark() {
      const { gridTools, sharing } = await materialSent.promise;
      const at = i => stage.locator('.bk-mark-item[data-index="' + i + '"]');
      const marks = (...items) => state('marks', items.join(','));
      async function start(id, i, subject) {
        await open(id, i, '圈一圈');
        await state('subject', subject);
        const tool = gridTools[key];
        assert.equal(tool.mode, 'mark');
        assert.equal(await stage.locator('.bk-mark-item').count(), tool.items.length + (tool.trees?.length ?? 0));
      }
      async function stroke(first, last) {
        const a = await at(first).boundingBox(), b = await at(last).boundingBox();
        const x = a.x + a.width / 2, y = a.y + a.height / 2;
        await dragGrid(x, y, b.x + b.width / 2 - x, b.y + b.height / 2 - y);
      }

      await start('74-1.2', 0, 'week');
      assert.deepEqual(gridTools[key].days, [7, 7, 7, 7, 2]);
      await at(4).tap(); await stroke(1, 3); await marks(4, 1, 2, 3);
      await button('undo').tap(); await marks(4);
      await stroke(1, 2); await marks(4, 1, 2);
      await panelShot('日历圈排');
      await submit('交日历', /日历圈排，孩子.*圈第5排.*退一步.*圈第2、3排.*第5排只有29、30日.*还没圈。/u,
        /动手对照.*第5排圈着.*印了2天.*第2排印了7天。/u);
      await start('74-1.2', 1, 'week'); await marks();
      await at(0).tap(); await marks(0);
      await play('hint', '.bk-guide-light', '两个星期的提示', 2);
      await marks(0);
      await start('74-1.2', 3, 'week'); await marks();
      await at(2).tap(); await marks(2);
      await start('76-1.2', 0, 'keys');
      await stroke(6, 0); await marks(6, 5, 4, 3, 2, 1, 0);
      await stroke(3, 1); await marks(6, 5, 4, 0);
      await panelShot('琴键圈组');

      await start('79-1.2', 0, 'fish');
      assert.deepEqual(sharing['79-1.2'][0], [1, 3]);
      await stroke(0, 1); await at(4).tap(); await marks(0, 1, 4);
      await panelShot('圈小鱼');
      await button('demo').tap();
      await page.waitForFunction(() => {
        const view = document.querySelector('#st-frame').contentDocument;
        const n = view.querySelectorAll('.bk-guide[data-step="1"] .bk-guide-light').length;
        return n >= 2 && n < 5;
      }, null, { timeout: 18000 });
      await page.locator('#st-pp.on').tap();
      await page.locator('#st-pp:not(.on)').waitFor();
      const n = await guide.locator('.bk-guide-light').count();
      assert.ok(n >= 2 && n < 6);
      assert.equal(await guide.locator('[data-region]').count(), 0, '鱼还没数完，算式暂不填');
      const prompt = await ask('圈鱼示范中提问', false, false);
      assert.ok(prompt.includes('小鱼示范中，标亮第' + [1, 2, 3, 4, 5].slice(0, n).join('、') + '条鱼'), prompt.slice(-1900));
      assert.match(prompt, /孩子的圈图暂时收起.*最后圈了3条鱼/u);
      assert.doesNotMatch(prompt, /动手对照/u, '示范中不把孩子上一笔当作眼前的变化');
      if (await guide.isVisible()) await page.locator('#st-guide-close').tap();
      await marks(0, 1, 4);
      await start('79-1.2', 2, 'blocks'); await marks();
      await at(6).tap(); await stroke(0, 2); await marks(6, 0, 1, 2);
      await play('example', '[data-region]', '积木数完填式', 3);
      await marks(6, 0, 1, 2);
      await panelShot('积木圈组');

      await start('80-1.1', 0, 'road');
      assert.deepEqual(sharing['80-1.1'][0], [1, 2, 3]);
      const { items, trees, box: [l, t, r, b] } = gridTools[key];
      // 从原图上「5 米」的中间点下去，不能吸到两边的树干。
      const paper = await stage.locator('.bk-mark-board canvas').boundingBox();
      await page.touchscreen.tap(paper.x + paper.width * ((items[0][0] + items[0][2]) / 2 - l) / (r - l),
        paper.y + paper.height * (122 - t) / (b - t));
      await marks(0);
      await button('undo').tap(); await marks();
      await stroke(9, 10); await stroke(0, 2); await marks(9, 10, 0, 1, 2);
      await button('reset').tap(); await marks();
      await button('undo').tap(); await marks(9, 10, 0, 1, 2);
      for (const viewport of [{ width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1024, height: 768 }]) {
        await resize(viewport);
        if (viewport.width === 390) {
          await at(18).tap(); await marks(9, 10, 0, 1, 2, 18);
          await at(18).tap();
        }
        await marks(9, 10, 0, 1, 2);
        await panelShot('树和路段' + viewport.width);
        assert.ok(await panel.evaluate(el => [...el.querySelectorAll('canvas, button')].every(child => {
          const r = child.getBoundingClientRect();
          return r.x >= 0 && r.y >= 0 && r.right <= innerWidth + .5 && r.bottom <= innerHeight + .5;
        })), '树、路段和按钮看全 ' + viewport.width);
      }
      await button('close').tap();
      const ink = stage.locator('.bk-mark-ink');
      await ink.waitFor({ state: 'attached' });
      assert.ok(await ink.evaluate(c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(v => v > 0)));
      await shot('树和路段原图');
      const street = await submit('交树和路段', /树和路段，孩子.*圈第1、2棵树.*圈第1、2、3段路.*重来.*退一步.*最后圈了2棵树、3段路.*还没圈。/u,
        /动手对照.*取消了第10棵树的圈。现在圈着2棵树、3段路。/u);
      const colors = await samples(street, [
        ...items.map(([l, t, r]) => [(l + r) / 2, t + 2 / aspect]),
        ...trees.map(([l, t, , b]) => [l - 4, (t + b) / 2]),
      ]);
      assert.deepEqual(colors.slice(0, items.length).map(([r, g]) => g > r + 40), items.map((_, i) => i < 3), '交图保留三段路的绿圈');
      assert.deepEqual(colors.slice(items.length).map(([r, g]) => r > g + 40), trees.map((_, i) => i < 2), '交图保留两棵树的橙圈');
      await start('79-1.2', 0, 'fish'); await marks(0, 1, 4);
      await start('74-1.2', 0, 'week'); await marks(4, 1, 2);
      await start('74-1.2', 1, 'week'); await marks(0);
      assert.equal(await page.evaluate(() => window.guideTurns.length), 3);
      assert.deepEqual(failures, []);
      console.log(engine + ' 通过。原页七处入口、逐组圈数和中途定格、滑动撤回、树和路分开圈、转屏、交图与跨问续做。');
    }
    async function garden() {
      const { gridTools, sharing } = await materialSent.promise;
      const leaf = i => stage.locator('.bk-garden-leaf[data-leaf="' + i + '"]');
      const flower = i => stage.locator('.bk-garden-flower[data-flower="' + i + '"]');
      const petal = i => stage.locator('.bk-garden-petal[data-petal="' + i + '"]');
      const bloom = stage.locator('.bk-garden-bloom'), back = stage.locator('.bk-garden-back');
      const lines = value => state('lines', value);
      const paint = (second, third = 0) => state('paint', [511, second, third, 0, 0, 0, 0, 0, 0].join(','));
      async function close() {
        await button('close').tap();
        const marks = stage.locator('.bk-garden-marks');
        await marks.waitFor({ state: 'attached' });
        assert.ok(await marks.evaluate(c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(v => v > 0)));
      }
      await open('74-1.3', 0, '连一连');
      const { leaves, flowers } = gridTools[key];
      assert.deepEqual(Object.keys(gridTools[key]).sort(), ['flowers', 'leaves', 'mode', 'starts']);
      assert.deepEqual(gridTools[key].starts, [0, 2, 4, 6, 8]);
      assert.deepEqual(gridTools[key].flowers.map(f => f.name), ['21的莲花', '42的莲花', '35的莲花', '28的莲花', '14的莲花']);
      await lines('-1,-1,-1,-1,-1');
      await leaf(0).tap(); await flower(0).tap();
      await lines('0,-1,-1,-1,-1');
      await flower(0).tap(); await leaf(1).tap();
      await lines('0,0,-1,-1,-1');
      await shot('两片荷叶连到同一朵');
      key = '79.74-1.3/2';
      await play('hint', '.bk-guide-light', '只提示七乘三');
      await lines('0,0,-1,-1,-1');
      await play('example', '.bk-guide-link', '只示范七乘三');
      const a = await leaf(0).boundingBox(), b = await flower(1).boundingBox();
      await dragGrid(a.x + a.width / 2, a.y + a.height / 2, b.x + b.width / 2 - a.x - a.width / 2, b.y + b.height / 2 - a.y - a.height / 2);
      await lines('1,0,-1,-1,-1');
      await leaf(0).tap(); await flower(1).tap();
      await lines('-1,0,-1,-1,-1');
      await button('undo').tap();
      await lines('1,0,-1,-1,-1');
      await leaf(2).tap(); await flower(3).tap();
      await lines('1,0,3,-1,-1');
      await shot('交叉连线');
      await panelShot('连一连');
      assert.equal(await page.evaluate(() => window.guideTurns.length), 0);
      const pond = await submit('交连线', /荷叶连线，孩子.*七乘六连到21的莲花.*从21的莲花反找七乘三.*七乘六从21的莲花改连到42的莲花.*取消七乘六到42的莲花的连线.*退一步.*七乘四连到28的莲花.*七乘二、七乘五还没连。/u);
      const [left, top, right] = leaves[2].box, [l, , r, bottom] = flowers[3].box;
      const [[red, green, blue]] = await samples(pond, [[(left + right + l + r) / 4, (top + bottom) / 2]]);
      assert.ok(blue > green + 40 && red > green + 15, '七乘四连到28的紫线在原题上');
      await close(); await shot('荷叶原图');
      await open('77-1', 0, '染一染');
      assert.deepEqual(Object.keys(gridTools[key]).sort(), ['flowers', 'mode', 'printed', 'starts']);
      assert.deepEqual(gridTools[key].starts, [0, 1, 3, 5, 7, 9, 11, 13, 15]);
      assert.equal(Object.values(gridTools).filter(t => t.mode === 'petals').length, 1, '整枝只下发一次');
      assert.deepEqual(sharing['77-1'][0], [1, 3, 5, 7, 9, 11, 13, 15]);
      assert.equal(gridTools['82.77-1/17'], undefined);
      await paint(0);
      assert.ok(await flower(0).isDisabled());
      await flower(1).tap(); await state('flower', '1');
      for (const i of [2, 0, 6]) await petal(i).tap();
      await paint(69);
      await shot('只染三瓣');
      await panelShot('染一染');
      await button('demo').tap();
      await page.waitForFunction(() => {
        const view = document.querySelector('#st-frame').contentDocument;
        const n = view.querySelectorAll('.bk-guide[data-from="1"] .bk-guide-tint').length;
        return n >= 2 && n < 7;
      }, null, { timeout: 18000 });
      await page.locator('#st-pp.on').tap();
      await page.locator('#st-pp:not(.on)').waitFor();
      const n = await guide.locator('.bk-guide-tint').count();
      assert.ok(n > 0 && n < 9);
      const prompt = await ask('逐瓣示范中提问', false, false);
      assert.ok(prompt.includes('梅花示范中，第1朵是书上印红的，第2朵染了' + n + '瓣'), prompt.slice(-1900));
      assert.match(prompt, /孩子的梅花图暂时收起.*第2朵染了3瓣/u);
      if (await guide.isVisible()) await page.locator('#st-guide-close').tap();
      await paint(69);
      await flower(1).tap(); await bloom.tap(); await paint(511);
      await petal(3).tap(); await paint(503);
      await back.tap(); await flower(2).tap(); await bloom.tap(); await paint(503, 511);
      await bloom.tap(); await paint(503);
      await button('undo').tap(); await paint(503, 511);
      await state('flower', '2');
      for (const viewport of [{ width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1024, height: 768 }]) {
        await resize(viewport);
        await paint(503, 511);
        await shot('梅花放大' + viewport.width);
        assert.ok(await panel.evaluate(el => [...el.querySelectorAll('canvas, button')].every(child => {
          const r = child.getBoundingClientRect();
          return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
        })), '转屏后花瓣和按钮看全 ' + viewport.width);
      }
      await back.tap(); await shot('看整枝梅花');
      await panelShot('看整枝');
      await button('reset').tap(); await paint(0);
      await button('undo').tap(); await paint(503, 511);
      const branch = await submit('交梅花', /梅花染色，孩子.*第1朵是书上印红的.*染红第2朵第3、1、7瓣.*补满第2朵.*擦去第2朵第4瓣.*补满第3朵.*清空第3朵.*重来.*退一步.*染满了第3朵.*第2朵染了8瓣，第4瓣还空着.*还空着。/u);
      const colors = await samples(branch, gridTools[key].flowers[1].map(([l, t, r, b]) => [(l + r) / 2, (t + b) / 2]));
      assert.deepEqual(colors.map(([r, g]) => r > g + 36), [true, true, true, false, true, true, true, true, true]);
      await close(); await shot('梅花原图');
      await open('74-1.3', 8, '连一连'); await lines('1,0,3,-1,-1');
      await open('77-1', 11, '染一染'); await paint(503, 511);
      // 触屏吸附可能把点击交给相邻花瓣。窄屏逐瓣验落点，最后再确认整枝上的其他花没有变化。
      await resize({ width: 320, height: 480 });
      await flower(6).tap(); await state('flower', '6');
      for (let i = 0; i < 9; i++) {
        await petal(i).tap();
        await state('paint', [511, 503, 511, 0, 0, 0, (1 << (i + 1)) - 1, 0, 0].join(','));
      }
      await back.tap(); await shot('窄屏整枝');
      await flower(1).tap(); await state('flower', '1');
      await button('undo').tap(); await state('flower', '');
      await state('paint', '511,503,511,0,0,0,255,0,0');
      assert.equal(await page.evaluate(() => window.guideTurns.length), 3);
      if (packRevision >= 13 && material.some(p => p.printed === 85 && !p.fallback)) {
        await page.setViewportSize({ width: 1024, height: 768 });
        await open('85-1', 6, '连一连');
        const tool = gridTools['90.85-1/0'];
        assert.equal(tool.leaves.length, 12);
        assert.deepEqual(tool.flowers.map(f => f.name), ['9的莲花', '7的莲花', '8的莲花']);
        const dst = Array(12).fill(-1);
        await lines(dst.join(','));
        await leaf(3).tap(); await flower(1).tap();
        await flower(1).tap(); await leaf(11).tap();
        dst[3] = dst[11] = 1;
        await lines(dst.join(','));
        await shot('上下两排同商');
        await close();
        await open('85-1', 22, '连一连');
        await play('hint', '.bk-guide-light', '第十二片提示');
        await lines(dst.join(','));
        await play('example', '.bk-guide-link', '第十二片单独示范');
        await lines(dst.join(','));
        await leaf(11).tap(); await flower(0).tap();
        await button('undo').tap();
        await lines(dst.join(','));
        await submit('交同商连线', /荷叶连线，孩子.*十四除以二连到7的莲花.*从7的莲花反找二十一除以三.*二十一除以三从7的莲花改连到9的莲花.*退一步/u);
      }
      assert.deepEqual(failures, []);
      console.log(engine + ' 通过。荷叶双向连线、共用一朵和改线，梅花原图、逐瓣定格、整朵染擦、转屏、两次交图与跨页续做。');
    }
    async function circleGroups() {
      const { gridTools, moving, sharing } = await materialSent.promise;
      const grid = button('grid');
      async function cell(row, column, across = 0, down = 0) {
        const box = await grid.boundingBox();
        const { left, top, unit } = await grid.evaluate(c => ({
          left: +c.dataset.left / c.width, top: +c.dataset.top / c.height, unit: +c.dataset.unit / c.width,
        }));
        const size = unit * box.width;
        const x = box.x + left * box.width + (column + .5) * size, y = box.y + top * box.height + (row + .5) * size;
        if (across || down) await dragGrid(x, y, across * size, down * size);
        else await page.touchscreen.tap(x, y);
      }
      async function check(axis, bands) {
        await state('axis', axis);
        await state('bands', bands);
      }
      async function enter(id, from, each) {
        await open(id, from, '圈一圈');
        const size = id === '81-2' ? { height: 8, width: 7 } : { height: 6, width: 9 };
        assert.deepEqual(gridTools[key], { mode: 'array', ...size, ...(each && { each }) });
        assert.ok((await button('head').textContent()).includes(each ? '每' + each + '格' : '一共有几格'));
        await check('', '');
        assert.equal(await panel.locator('[aria-pressed="true"]').count(), 0);
      }
      assert.deepEqual(moving['81-2'], [[1,3,5], []]);
      assert.deepEqual(sharing['82-1'], [[2,4]]);
      await enter('81-2', 0);
      await cell(1, 3);
      await check('', '');
      await stage.locator('.bk-array-column').tap();
      await check('column', '3');
      await enter('81-2', 2, 8);
      await cell(2, 1, 4);
      await check('row', '2');
      await cell(0, 3);
      await check('row', '2,0');
      await shot('先圈两行');
      await cell(1, 1, 0, 5);
      await check('column', '1');
      await button('undo').tap();
      await check('row', '2,0');
      await cell(2, 2);
      await check('row', '0');
      assert.equal(await page.evaluate(() => window.guideTurns.length), 0);
      await submit('交横圈', /方格分组，孩子.*圈第3行.*圈第1行.*改为竖着圈第2列.*退一步，恢复第3、1行.*取消第3行的圈.*最后横着圈了1组，每组7格。.*还没圈。/u);
      await play('hint', '.bk-guide-array[data-axis="column"][data-bands="0"]', '示范只圈一列');
      await check('row', '0');
      await button('demo').tap();
      // 每圈只停几百毫秒，按屏幕帧等第三圈，避免普通定位器轮询时恰好错过。
      await page.waitForFunction(() => {
        const view = document.querySelector('#st-frame').contentDocument;
        const n = view.querySelectorAll('.bk-guide-array[data-axis="column"] rect').length;
        return n >= 3 && n < 7;
      }, null, { timeout: 24000 });
      await page.locator('#st-pp.on').tap();
      await page.locator('#st-pp:not(.on)').waitFor();
      const count = await guide.locator('.bk-guide-array rect').count();
      assert.ok(count >= 3 && count < 7);
      await shot('逐列圈到一半');
      const prompt = await ask('圈列示范中提问', false, false);
      assert.ok(prompt.includes('方格示范中，标亮第' + Array.from({ length: count }, (_, i) => i + 1).join('、') + '列，' + count + '组，每组8格'));
      assert.match(prompt, /孩子的圈图暂时收起.*最后横着圈了1组，每组7格/u);
      if (await guide.isVisible()) await page.locator('#st-guide-close').tap();
      await check('row', '0');
      await enter('81-2', 4, 7);
      await stage.locator('.bk-array-row').tap();
      await cell(4, 2);
      await check('row', '4');
      await button('demo').tap();
      await guide.locator('.bk-guide-array[data-axis="row"]').waitFor();
      await page.locator('#st-guide-other').tap();
      await stage.locator('.bk-guide[data-method="想乘法"][data-from="2"]').waitFor();
      assert.equal(await guide.locator('.bk-guide-array').count(), 0);
      await page.locator('#st-guide-close').tap();
      await check('row', '4');
      await enter('82-1', 0, 9);
      await cell(0, 0, 5);
      await check('row', '0');
      await enter('82-1', 1, 9);
      await play('example', '.bk-guide-array[data-axis="row"][data-bands="0,1,2,3,4,5"]', '示范圈六行');
      await check('', '');
      await enter('82-1', 3, 6);
      await stage.locator('.bk-array-column').tap();
      for (let i = 8; i >= 0; i--) await cell(1, i);
      const all = '8,7,6,5,4,3,2,1,0';
      await check('column', all);
      for (const viewport of [{ width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1024, height: 768 }]) {
        await page.setViewportSize(viewport);
        await check('column', all);
        await shot('圈列' + viewport.width);
        assert.ok(await panel.evaluate(el => [...el.querySelectorAll('canvas, .bk-cut-tools button, .bk-cut-close')].every(child => {
          const r = child.getBoundingClientRect();
          return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 44 && child.scrollWidth <= child.clientWidth;
        })), '转屏后方格和按钮看全 ' + viewport.width);
      }
      await button('reset').tap(); await check('', '');
      await button('undo').tap(); await check('column', all);
      await submit('交竖圈', /方格分组，孩子.*重来.*退一步.*最后竖着圈了9组，每组6格。按圈的先后是第9、8、7、6、5、4、3、2、1列。所有方格都圈到了。/u);
      await open('81-2', 2, '圈一圈'); await check('row', '0');
      await open('81-2', 0, '圈一圈'); await check('column', '3');
      assert.equal(await page.evaluate(() => window.guideTurns.length), 3);
      assert.deepEqual(failures, []);
      console.log(engine + ' 通过。两页六个圈选入口、换方向、取消与撤回、提示和换法、示范定格、转屏、跨页返回及两次交图。');
    }
    async function changeRides() {
      const { gridTools } = await materialSent.promise;
      assert.deepEqual(gridTools['88.83-1/0'], { mode: 'ride', cabins: 3, each: 4, seats: 2 });
      const car = i => stage.locator('.bk-ride-car[data-car="' + i + '"]');
      const cabin = i => stage.locator('.bk-ride-cabin[data-cabin="' + i + '"]');
      const gather = stage.locator('.bk-ride-gather'), add = stage.locator('.bk-ride-add');
      const scene = guide.locator('.bk-guide-ride');
      await open('83-1', 0, '换一换');
      await state('cars', '');
      assert.equal(await stage.locator('.bk-ride-car').count(), 1, '只给一辆空车，留给孩子自己添');
      const a = await cabin(1).boundingBox(), b = await car(0).boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
      await page.mouse.up();
      await state('cars', '1');
      await cabin(2).tap(); await car(0).tap();
      await state('cars', '1,2');
      await add.tap();
      await state('cars', '1,2|');
      await shot('两舱同车');
      await play('hint', '.bk-guide-ride[data-boarded="0"]', '换车提示');
      await state('cars', '1,2|');
      await gather.tap();
      await state('gathered', 'true');
      await button('undo').tap();
      await state('gathered', 'false');
      assert.equal(await page.evaluate(() => window.guideTurns.length), 0);
      await submit('交混舱', /换乘，孩子.*第2舱1人上第1辆车.*第3舱1人上第1辆车.*添1辆空车.*一起下车.*退一步.*最后2人已上车.*还剩4、3、3人.*另有1辆空车。按车号依次坐了2、0人。第2舱有1人坐在第1辆车，第3舱有1人坐在第1辆车。/u);

      await button('demo').tap();
      await guide.locator('.bk-guide-ride[data-gathered="true"][data-boarded="2"]').waitFor({ timeout: 35000 });
      await shot('先总数再分组');
      await page.locator('#st-guide-other').tap();
      await stage.locator('.bk-guide[data-method="一舱换两辆"] .bk-guide-ride[data-boarded="4"]').waitFor({ timeout: 25000 });
      await page.locator('#st-pp.on').tap();
      await page.locator('#st-pp:not(.on)').waitFor();
      assert.equal(await scene.getAttribute('data-gathered'), 'false');
      await shot('一舱换两辆');
      const prompt = await ask('换乘示范中提问', false, false);
      assert.match(prompt, /换乘示范中，\d+人已上车/u);
      assert.match(prompt, /孩子的换乘图暂时收起.*最后2人已上车/u);
      if (await guide.isVisible()) await page.locator('#st-guide-close').tap();
      await state('cars', '1,2|');
      await button('reset').tap(); await state('cars', '');
      await gather.tap(); await state('gathered', 'true');
      for (let i = 0; i < 6; i++) {
        if (i) await add.tap();
        await car(i).tap(); await car(i).tap();
      }
      const full = '0,0|0,0|1,1|1,1|2,2|2,2';
      await state('cars', full);
      await button('close').tap();
      await button('open').tap();
      for (const viewport of [{ width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1024, height: 768 }]) {
        await page.setViewportSize(viewport);
        await state('cars', full);
        await shot('换乘' + viewport.width);
        assert.ok(await panel.evaluate(el => [...el.querySelectorAll('canvas, .bk-cut-tools button, .bk-cut-close')].every(child => {
          const r = child.getBoundingClientRect();
          return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 44 && child.scrollWidth <= child.clientWidth;
        })), '转屏后车和按钮看全 ' + viewport.width);
      }
      await button('undo').tap(); await state('cars', full.slice(0, -2));
      await car(5).tap(); await state('cars', full);
      await submit('交一起换乘', /换乘，孩子.*先一起下车，再从等候区上车。最后12人全部上车。6辆车有人坐，其中6辆坐满，没有空车。按车号依次坐了2、2、2、2、2、2人。第1舱有4人坐在第1、2辆车.*第3舱有4人坐在第5、6辆车。/u);
      assert.equal(await page.evaluate(() => window.guideTurns.length), 3);
      assert.deepEqual(failures, []);
      console.log(engine + ' 通过。换乘提示、两种示范、定格追问、混舱与集中候车、转屏、两次交图与操作过程。');
    }
    try {
      if (process.argv.includes('--mark')) return await mark();
      if (process.argv.includes('--garden')) return await garden();
      if (process.argv.includes('--array')) return await circleGroups();
      if (process.argv.includes('--ride')) return await changeRides();
      if (packRevision >= 13) {
        await open('80-1.3', 0, '摆一摆');
        await state('groups', 1);
        await play('hint', '.bk-guide-groups[data-groups="1"]', '一组起步');
        await move('add'); await state('groups', 2);
        await play('example', '.bk-guide-groups[data-groups="7"]', '接着摆七组');
        await state('groups', 2);
      }
      await open('76-1.4', 0, '摆一摆');
      await state('groups', 2);
      await move('add'); await move('remove'); await button('undo').tap();
      await state('groups', 3);
      await play('hint', '.bk-guide-groups', '整组示范');
      await state('groups', 3);
      await shot('摆一摆');
      assert.equal(await page.evaluate(() => window.guideTurns.length), 0);
      await submit('交分组', /乘法分组，孩子.*添1组.*拿走1组.*退一步.*最后3组，每组6个，共18个。/u);
      await open('76-1.5', 0, '跳一跳');
      await move('right'); await state('jumps', '14');
      await open('76-1.5', 9, '跳一跳');
      await state('jumps', '');
      await move('left'); await move('right'); await move('left'); await move('left');
      await state('jumps', '72,80,72,64');
      await play('example', '.bk-guide-jump', '倒跳示范');
      await state('jumps', '72,80,72,64');
      await shot('跳一跳');
      await submit('交数轴', /数轴跳跃，孩子.*向左跳到72.*向右跳到80.*80 → 72 → 80 → 72 → 64，共4跳，停在64。/u);
      await open('76-1.5', 0, '跳一跳');
      await state('jumps', '14');
      await open('75-1', 0, '跳一跳');
      await move('right'); await state('jumps', '8');
      await open('80-1.4', 0, '分一分');
      await state('piles', '0,0');
      assert.equal(await stage.locator('.bk-math-plate').count(), 0);
      const source = await stage.locator('.bk-math-stock').boundingBox(), target = await pile(0).boundingBox();
      await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
      await page.mouse.down();
      await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 6 });
      await page.mouse.up();
      await state('piles', '1,0');
      await pile(0).tap();
      await play('hint', '.bk-guide-share[data-piles="1,1"][data-rest="8"]', '分杯子提示');
      await state('piles', '2,0');
      await play('example', '.bk-guide-share[data-piles="5,5"][data-rest="0"]', '分杯子示范');
      await state('piles', '2,0');
      await move('take'); await pile(0).tap();
      await state('piles', '1,0');
      for (const i of [1,0,1,0,1]) await pile(i).tap();
      await state('piles', '3,3');
      await state('rest', 4);
      await shot('分杯子');
      await submit('交杯子', /实物平均分，孩子.*第1盘收回1个.*轮流放.*最后各盘依次有3、3个，还剩4个没分，每盘一样多。/u);
      await open('81-3.1', 2, '分一分');
      await state('piles', '0');
      await state('rest', 32);
      for (let i = 0; i < 8; i++) await pile(0).tap();
      await move('plate');
      await pile(1).tap();
      await state('piles', '8,1');
      await play('example', '.bk-guide-share[data-piles="8,8,8,8"][data-rest="0"]', '分圆片示范');
      for (const viewport of [{ width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1024, height: 768 }]) {
        await page.setViewportSize(viewport);
        await state('piles', '8,1');
        await shot('分圆片' + viewport.width);
        const fits = await panel.evaluate(el => [...el.querySelectorAll('canvas, .bk-cut-tools button, .bk-cut-close')].every(child => {
          const r = child.getBoundingClientRect();
          return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 44 && child.scrollWidth <= child.clientWidth;
        }));
        assert.ok(fits, '转屏后画板和按钮看全 ' + viewport.width);
      }
      await submit('交圆片', /实物平均分，孩子.*加1个空盘.*第2盘放入1个.*8、1个，还剩23个没分.*正好放了8个的有1盘。/u);
      await open('81-3.1', 4, '分一分');
      await state('piles', '0');
      await move('plate'); await button('undo').tap(); await state('piles', '0');
      assert.equal(await page.evaluate(() => window.guideTurns.length), 4);
      if (packRevision >= 14) {
        const side = n => panel.locator('.bk-work-area[data-values="' + n + '"]').waitFor({ timeout: 5000 });
        const layer = name => panel.getByRole('button', { name, exact: true }).tap({ timeout: 5000 });
        await open('80-1.5', 8, '摆一摆');
        await side(5);
        await layer('添一层'); await layer('添一层'); await side(7);
        await play('hint', '.bk-guide-work[data-values="5"]', '棋盘提示');
        await side(7);
        await play('example', '.bk-guide-work[data-values="6"]', '棋盘示范');
        await side(7);
        await layer('拿走一层'); await side(6);
        await button('undo').tap(); await side(7);
        await submit('交棋盘', /卡片与点图，孩子.*添一层.*36颗.*添一层.*49颗.*拿走一层.*36颗.*退一步.*最后的图：棋盘每边7颗，共49颗。/u);
        assert.equal(await page.evaluate(() => window.guideTurns.length), 5);
      }
      assert.deepEqual(failures, []);
    } catch (e) {
      await shot('教具中断');
      console.error(key, await page.evaluate(() => window.guideTrace.slice(-10)), failures);
      throw e;
    }
    console.log(engine + ' 通过。乘法分组、数轴往返、分杯子、添盘分圆片，分步示范、继续、转屏、换问返回、交图与操作过程。');
    return;
  }
  if (process.argv.includes('--cut')) {
    const button = name => stage.locator('.bk-cut-' + name);
    const grid = button('grid');
    const task = stage.locator('.bk-grid-task');
    async function more(name) {
      await stage.locator('.bk-grid-options').tap();
      await button(name).tap();
    }
    const prediction = await stage.locator('.bk-grid-predict').innerText();
    assert.match(prediction, /右图/u);
    assert.equal(await page.locator('#st-mark:visible, #st-nav:visible, #st-toc:visible').count(), 0);
    assert.equal(await stage.locator('.bk-explain, .bk-hint').count(), 0);
    const position = (x, y, n) => stage.locator('.bk-cut-grid[data-x="' + x + '"][data-y="' + y + '"][data-turns="' + n + '"]').waitFor({ timeout: 5000 });
    const drag = async (x, y, dx, dy) => {
      const box = await grid.boundingBox(), unit = box.width / 11;
      await dragGrid(box.x + x * unit, box.y + y * unit, dx * unit, dy * unit);
    };
    await button('open').tap({ timeout: 5000 });
    await position(0, 1, 0);
    if (out) await button('panel').screenshot({ path: join(out, engine + '-自己拼.png') });
    assert.equal(await page.locator('#st-go').isVisible(), false);
    await drag(3.5, 5.5, 1, 0);
    await position(1, 1, 0);
    assert.equal(await grid.getAttribute('data-overlap'), '4');
    assert.match(await task.textContent(), /叠在一起/u);
    await shot('方格重叠');
    await more('undo');
    await position(0, 1, 0);
    await button('turn').tap();
    await position(0, 1, 1);
    await more('reset');
    await position(0, 1, 0);
    await more('undo');
    await position(0, 1, 1);
    await more('hint');
    await stage.locator('.bk-guide[data-step="' + start + '"]').waitFor();
    await played('右图', 'hint');
    assert.equal(await guide.getAttribute('data-step'), String(start), '第一次给提示停在切线，不先替孩子旋转');
    assert.equal(await page.locator('#st-nx').isVisible(), false);
    assert.equal(await page.locator('#st-guide-full').isVisible(), false);
    await shot('观察切线');
    await page.locator('#st-guide-close').tap();
    await position(0, 1, 1);
    await more('hint');
    await stage.locator('.bk-guide[data-step="' + (start + 1) + '"]').waitFor();
    await page.locator('#st-pp:not(.on)').waitFor();
    await page.locator('#st-guide-close').tap();
    await position(0, 1, 1);
    await more('demo');
    await stage.locator('.bk-guide[data-step="' + (start + 1) + '"]').waitFor();
    assert.equal(await grid.count(), 0);
    await shot('看切拼示范');
    await page.locator('#st-guide-close').tap();
    await position(0, 1, 1);
    await page.setViewportSize({ width: 768, height: 1024 });
    await position(0, 1, 1);
    await drag(3.5, 2.5, 5, -1);
    await position(5, 0, 1);
    assert.equal(await grid.getAttribute('data-overlap'), '0');
    assert.equal(await stage.locator('.bk-strip > path[stroke-linecap], .bk-ink > path').count(), 0);
    assert.match(await task.textContent(), /拼成正方形了/u);
    assert.equal(await button('turn').count(), 0);
    await shot('方格竖屏');
    await button('close').tap();
    await button('open').waitFor();
    await tapBox(shape.explanation.grids.中图.box, false);
    await stage.locator('.bk-grid-predict').waitFor();
    assert.match(await stage.locator('.bk-grid-predict').innerText(), /中图和左图/u);
    assert.equal(await button('open').innerText(), '我想好了');
    assert.equal(await page.locator('#st-go').isVisible(), false);
    await tapBox(shape.explanation.grids.右图.box, false);
    assert.equal(await button('open').innerText(), '拼一拼');
    await button('open').tap();
    await position(5, 0, 1);
    for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      await page.waitForFunction(width => document.querySelector('#st-frame').contentWindow.innerWidth === width, viewport.width);
      await position(5, 0, 1);
      const fits = await button('panel').evaluate(el => [...el.querySelectorAll('canvas, button')].every(child => {
        const r = child.getBoundingClientRect();
        return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 44 && child.scrollWidth <= child.clientWidth;
      }));
      assert.ok(fits, '小屏转向后，方格和按钮仍能看全');
      await shot('方格小屏' + viewport.width);
    }
    await page.setViewportSize({ width: 1024, height: 768 });
    await shot('方格横屏');
    assert.equal(await page.evaluate(() => window.guideTurns.length), 0, '摆放、撤回和播放没有叫老师');
    async function submitGrid(label) {
      const { run, image } = await submitTool(label);
      // 查老师收到的原图下方是否确有孩子留下的橙色和蓝色方格，防止只发了文字。
      const colors = await page.evaluate(async data => {
        const img = new Image(); img.src = 'data:image/jpeg;base64,' + data; await img.decode();
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 160;
        const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0, 160, 160);
        const px = ctx.getImageData(0, 80, 160, 80).data;
        let orange = 0, blue = 0;
        for (let i = 0; i < px.length; i += 4) {
          if (px[i] - px[i + 2] > 110) orange++;
          if (px[i + 2] - px[i] > 95) blue++;
        }
        return { orange, blue };
      }, readFileSync(image).toString('base64'));
      assert.ok(colors.orange > 350 && colors.blue > 500, JSON.stringify(colors));
      return { prompt: run.prompt, ...colors };
    }
    const run = await submitGrid('交拼图');
    const trail = run.prompt.match(/方格切拼，孩子的拼图正在显示。.*?拼成5行5列的正方形。/u)?.[0] ?? '';
    assert.match(trail, /孩子最近6步.*当时重叠4格.*退一步.*逆时针转了四分之一圈.*重来.*退一步.*提示已播完.*示范开始过.*向右移5格、向上移1格/u);
    if (out) writeFileSync(join(out, engine + '-老师看到的过程.txt'), trail + '\n');
    await page.waitForFunction(() => document.querySelector('#cv-cap.on')?.textContent.includes('方格一样多'), null, { timeout: 10000 });
    await position(5, 0, 1);
    await task.locator('strong').waitFor({ state: 'hidden' });
    const controls = await button('tools').boundingBox(), caption = await page.locator('#cv-cap').boundingBox();
    assert.ok(controls.y + controls.height <= caption.y, '老师追问时，字幕不遮拼图按钮');
    if (out) await page.waitForTimeout(350); // 等字幕淡入后再留图。
    await shot('老师追问');
    // 字幕收起再答，避免打断。孩子仍在原图上，不必每轮重复「口头题」。
    async function reply(words, waitingFor) {
      await page.locator('#cv-cap.on').waitFor({ state: 'hidden' });
      await service.enqueueTranscript(words);
      const { run } = await speak(words);
      await page.waitForFunction(s => document.querySelector('#cv-cap.on')?.textContent.includes(s), waitingFor, { timeout: 12000 });
      assert.equal(await stage.locator('[data-suggested]').count(), 0);
      await position(5, 0, 1);
      return run.prompt;
    }
    const reasoning = await reply('格子没多没少，我想再试一道。', '现在一共几格');
    assert.match(reasoning, /上一轮你问.*移动前后方格一样多/u);
    assert.doesNotMatch(reasoning, /动手对照/u);
    if (out) await page.waitForFunction(() => getComputedStyle(document.querySelector('#cv-cap')).opacity === '1');
    await shot('换一道口头题');
    const total = await reply('我数了六格。', '怎么想到六格');
    const reason = await reply('三格加三格，挪一下也没有变。', '接着来');
    for (const answer of [total, reason]) {
      assert.match(answer, /刚出的口头题.*两排方格，每排三格/u);
      assert.doesNotMatch(answer, /动手对照|方格切拼，孩子|备课核对/u);
    }
    assert.match(reason, /上一轮你问.*怎么想到六格/u);
    // 同一道题的三幅图共用草稿，但操作、讲解起点和交给老师的附图要按小问切换。
    async function switchGrid(name, label) {
      await button('close').tap();
      await button('open').waitFor();
      await tapBox(shape.explanation.grids[name].box, false);
      await button('open').waitFor();
      assert.equal(await stage.locator('.bk-practice').getAttribute('data-grid'), name === '左图' ? 'rows' : 'slide');
      assert.equal(await button('open').innerText(), label);
      await button('open').tap();
      await grid.waitFor();
      assert.equal(await button('turn').count(), 0);
      assert.equal(await page.locator('#st-go').isVisible(), false);
    }
    const rows = value => stage.locator('.bk-cut-grid[data-mode="rows"][data-rows="' + value + '"]').waitFor({ timeout: 5000 });
    const slide = value => stage.locator('.bk-cut-grid[data-mode="slide"][data-shift="' + value + '"]').waitFor({ timeout: 5000 });
    // 只有一步的提示在取配音时已显示第一帧。等到这一问真正播完再收起。
    async function played(name, help) {
      const key = '81.' + shape.id + '/' + methods[0].steps.findIndex(step => step.hit === name);
      await page.waitForFunction(([key, help]) => window.guideTrace.some(([t, k, h, done]) =>
        t === 'guided' && k === key && h === help && done), [key, help], { timeout: 18000 });
    }
    async function toggle(row, result) {
      const r = await grid.boundingBox();
      await page.touchscreen.tap(r.x + r.width / 2, r.y + (2 + row) * r.width / 11);
      await rows(result);
    }
    await switchGrid('左图', '我想好了');
    await task.locator('strong').waitFor();
    await rows('');
    await toggle(2, '2');
    await toggle(0, '2,0');
    await toggle(2, '0');
    await more('undo');
    await rows('2,0');
    await more('hint');
    await stage.locator('.bk-guide[data-step="0"]').waitFor();
    await played('左图', 'hint');
    assert.equal(await guide.locator('[data-region]').count(), 0);
    await page.locator('#st-guide-close').tap();
    await rows('2,0');
    await toggle(1, '2,0,1');
    if (out) await button('panel').screenshot({ path: join(out, engine + '-数一数.png') });
    const left = await submitGrid('交左图');
    assert.ok(left.orange > 2 * left.blue, '老师看到三排橙色、一排蓝色');
    const counted = left.prompt.match(/逐排数方格，.*?最后亮着第1、2、3排。/u)?.[0] ?? '';
    assert.match(counted, /点亮第3排.*点亮第1排.*点灭第3排.*退一步.*提示播完.*点亮第2排/u);
    assert.doesNotMatch(left.prompt, /方格切拼，孩子|平移方格，孩子/u);
    if (out) writeFileSync(join(out, engine + '-左图过程.txt'), counted + '\n');
    await switchGrid('中图', '我想好了');
    await slide(0);
    await drag(5.5, 3, 2, 0);
    await slide(2);
    assert.match(await task.textContent(), /还要往哪边挪/u);
    assert.equal(await stage.locator('.bk-grid-compare').count(), 0);
    await page.setViewportSize({ width: 768, height: 1024 });
    await slide(2);
    await more('demo');
    await stage.locator('.bk-guide[data-step="3"]').waitFor();
    await guide.locator('[data-region="76-格1"]').waitFor();
    await played('中图', 'example');
    await page.locator('#st-guide-close').tap();
    await slide(2);
    await drag(5.5, 3, -1, 0);
    await slide(1);
    await page.setViewportSize({ width: 1024, height: 768 });
    await slide(1);
    if (out) await button('panel').screenshot({ path: join(out, engine + '-移一移.png') });
    const middle = await submitGrid('交中图');
    assert.ok(Math.abs(middle.orange / middle.blue - 1) < .2, '老师看到两排橙色、两排蓝色');
    const shifted = middle.prompt.match(/平移方格，.*?最后4排已对齐，每排8格。/u)?.[0] ?? '';
    assert.match(shifted, /一起向右移2格.*示范播完.*一起向左移1格/u);
    assert.doesNotMatch(middle.prompt, /方格切拼，孩子|逐排数方格，孩子/u);
    if (out) writeFileSync(join(out, engine + '-中图过程.txt'), shifted + '\n');
    assert.match(await task.textContent(), /排齐了/u);
    assert.equal(await stage.locator('.bk-grid-compare').count(), 0);
    const point = async row => {
      const r = await grid.boundingBox();
      await page.touchscreen.tap(r.x + r.width / 2, r.y + (2 + row) * r.width / 11);
    };
    await point(1);
    await stage.locator('.bk-cut-grid[data-point="1"]').waitFor();
    assert.match(await task.textContent(), /总数变了吗/u);
    await shot('说理由');
    await stage.locator('.bk-grid-compare').tap();
    await rows('');
    assert.match(await task.textContent(), /新图/u);
    await point(0);
    await rows('0');
    assert.match(await task.textContent(), /和第三排比一比/u);
    await shot('换图再试');
    await point(2);
    await rows('2');
    assert.match(await task.textContent(), /第三排.*第一排/u);
    const changed = await submitGrid('交新图');
    assert.ok(changed.orange < changed.blue / 2, '新图只亮七格，不能交原图的两排橙色');
    assert.match(changed.prompt, /新图从上到下每排依次有8、8、7、8格。孩子指了新图第3排，这排有7格/u);
    assert.match(changed.prompt, /书上的手写答案属于原题/u);
    assert.doesNotMatch(changed.prompt, /本小问备课核对|的完整备课讲稿/u);
    await more('undo');
    await rows('0');
    await switchGrid('左图', '数一数');
    await rows('2,0,1');
    await more('reset');
    await rows('');
    await more('undo');
    await rows('2,0,1');
    assert.equal(await page.evaluate(() => window.guideTurns.length), 7, '四次交题、三次开口才叫老师');
    assert.deepEqual(failures, []);
    console.log(engine + ' 通过。第 76 页逐排数、移动两排、楼梯切拼，撤回、重来、提示和示范后继续、平板和手机转屏、换问再回、指排、换图、四次交图、答追问和两轮口头题。');
    return;
  }
  // 临时家庭里鼠标充当 Pencil，手指轻点仍走原来的触摸路径。
  const draw = async (x, y) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 48, y + 34, { steps: 8 });
    await page.mouse.up();
  };
  const draft = stage.locator('.bk-strip > path[stroke-linecap]'), original = stage.locator('.bk-ink > path');
  const padTop = (await stage.locator('.bk-strip-bg').boundingBox()).y;
  await draw(300, padTop - 80);
  await original.waitFor({ state: 'attached' });
  const digit = async (x, points) => {
    const y = (await stage.locator('.bk-strip-bg').boundingBox()).y + 56;
    await page.mouse.move(x + points[0][0], y + points[0][1]);
    await page.mouse.down();
    for (const [dx, dy] of points.slice(1)) await page.mouse.move(x + dx, y + dy, { steps: 3 });
    await page.mouse.up();
  };
  const five = [[24, 0], [3, 0], [2, 16], [12, 13], [22, 17], [24, 26], [17, 35], [7, 36], [0, 32]];
  await digit(360, [[0, 10], [6, 2], [18, 0], [25, 5], [24, 13], [1, 36], [26, 36]]);
  await draft.waitFor({ state: 'attached' });
  const draftStroke = await draft.getAttribute('d');
  async function editDraft(name) {
    await stage.locator('.bk-grid-options').tap();
    await stage.getByRole('button', { name }).tap();
  }
  await editDraft('清空草稿');
  await draft.waitFor({ state: 'detached' });
  assert.equal(await original.count(), 1);
  await editDraft('恢复草稿笔迹');
  assert.equal(await draft.getAttribute('d'), draftStroke);
  await fold();
  await stage.locator('.bk-noted').tap();
  assert.equal(await draft.getAttribute('d'), draftStroke);
  await stage.locator('.bk-grid-options').waitFor();
  await shot('找回草稿');
  const gone = page.waitForResponse(r => r.url().includes('/api/kid/leave?'));
  await draw(520, padTop + 120);
  await page.locator('#st-x').tap();
  assert.equal((await (await gone).json()).gone, true, '仅写画不留下空话题');
  await page.locator(tile).tap();
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  await original.waitFor({ state: 'attached', timeout: 6000 });
  await tapBox(shape.explanation.grids.右图.box, false);
  await draft.nth(1).waitFor({ state: 'attached', timeout: 6000 });
  assert.equal(await draft.first().getAttribute('d'), draftStroke);
  await editDraft('撤回草稿最后一笔');
  await draft.nth(1).waitFor({ state: 'detached' });
  await stage.getByRole('button', { name: '撤回本页笔迹最后一笔' }).tap();
  await original.waitFor({ state: 'detached' });
  await digit(399, [[12, 0], [3, 6], [0, 22], [5, 34], [15, 36], [23, 29], [24, 13], [20, 2], [11, 0]]);
  const submitted = await submitDraft('老师建议提示', '.bk-hint');
  assert.equal(heard.size, 0);
  await stage.locator('.bk-hint').tap();
  await stage.locator('.bk-guide[data-step="' + (start + 1) + '"]').waitFor();
  await page.locator('#st-pp:not(.on)').waitFor();
  await page.locator('#st-guide-close').tap();
  await editDraft('撤回草稿最后一笔');
  await draft.nth(1).waitFor({ state: 'detached' });
  assert.equal(await stage.locator('[data-suggested]').count(), 0);
  const revised = await submitDraft('老师建议讲解', '.bk-explain');
  assert.ok(!readFileSync(submitted).equals(readFileSync(revised)), '撤回后附图跟着变');
  await digit(400, five);
  await stage.locator('[data-suggested]').waitFor({ state: 'detached' });
  await editDraft('撤回草稿最后一笔');
  await stage.locator('.bk-grid-options').tap();
  await stage.locator('.bk-hint').tap();
  await draft.waitFor({ state: 'detached' });
  await stage.locator('.bk-guide[data-step="' + (start + 1) + '"]').waitFor();
  await page.locator('#st-pp:not(.on)').waitFor();
  assert.equal(await guide.getAttribute('data-step'), String(start + 1));
  assert.equal(await guide.locator('[data-region]').count(), 0);
  assert.equal(voiceUrl.searchParams.get('clip'), 'hint');
  assert.equal((await (await fetch(voiceUrl)).json()).times[0].length, 2);
  await shot('提示停下');
  await draw(440, 505);
  await stage.locator('.bk-example-ink path').waitFor({ state: 'attached', timeout: 4000 });
  assert.equal(await original.count(), 0);
  assert.equal(await draft.count(), 0);
  const button = await page.locator('#st-guide-full').boundingBox();
  const x = button.x + button.width / 2, y = button.y + button.height / 2;
  assert.equal(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [x, y]), 'st-guide-full');
  await page.touchscreen.tap(x, y);
  await stage.locator('.bk-guide[data-method="切拼"][data-step="' + start + '"]').waitFor();
  await guide.locator('.bk-guide-cut').waitFor({ state: 'attached' });
  assert.equal(await guide.locator('pattern image').count(), 1);
  await voice;
  await page.locator('#st-pp.on').waitFor();
  await shot('切线');
  await page.locator('#st-pp').tap();
  const paused = await guide.getAttribute('data-step');
  await page.waitForTimeout(350);
  assert.equal(await guide.getAttribute('data-step'), paused);
  const first = await ask('首次追问');
  assert.match(first, /孩子选中 PDF 第81张.*右图.*草稿纸上有1笔.*已播完提示.*已开始过示范讲解/u);
  assert.ok(!first.includes('这个小问已播完示范讲解'), '暂停不算播完');
  assert.match(first, /课本第 76 页，PDF 第 81 张，练一练第 3 题/u);
  assert.ok(first.includes('从第 ' + (start + 1) + ' 步（右图）点入') && !first.includes('的完整备课讲稿') && first.includes('这一步播放了配音。'), first.slice(-1800));
  assert.ok(!first.includes('三格配七格'));
  await page.locator('#st-pp').tap();
  await guide.locator('[data-region="76-格2"]').waitFor();
  assert.equal(await guide.locator('[data-region]').textContent(), '25');
  const positions = await guide.locator('[data-tile]').evaluateAll(nodes => nodes.map(g => {
    const r = g.querySelector('rect'), p = new DOMPoint(r.x.baseVal.value + .5, r.y.baseVal.value + .5).matrixTransform(r.getCTM());
    return [Math.round(p.x * 10), Math.round(p.y * 10)];
  }));
  assert.equal(positions.length, 25);
  assert.equal(new Set(positions.map(p => p[0])).size, 5);
  assert.equal(new Set(positions.map(p => p[1])).size, 5);
  assert.equal(new Set(positions.map(p => p.join())).size, 25);
  assert.equal(await guide.locator('[data-cut-piece] [data-tile]').count(), 10);
  await shot('五五二十五');
  await page.locator('#st-pp:not(.on)').waitFor();
  await page.locator('#st-guide-other').tap();
  await stage.locator('.bk-guide[data-method="配十"]').waitFor();
  const other = await ask('配十追问');
  assert.ok(other.includes('这个小问已播完示范讲解'), '换讲法后仍记得原小问看完了示范');
  // 可选讲法菜单会列出「切拼」观察段的停点，定格和完整稿仍只能来自「配十」。
  const pairing = other.replace('停在「' + methods[0].steps[start].say + '」', '');
  assert.ok(pairing.includes('右图首尾配十') && pairing.includes('三格配七格') && !pairing.includes('直直切一刀'), pairing.slice(-1600));
  const again = await ask('同一讲法再问');
  assert.ok(again.includes('右图首尾配十') && !again.includes('的完整备课讲稿'));
  await page.locator('#st-guide-other').tap();
  await stage.locator('.bk-guide[data-method="切拼"][data-step="' + start + '"]').waitFor();
  await page.setViewportSize({ width: 768, height: 1024 });
  await guide.waitFor();
  assert.equal(await guide.getAttribute('data-zone'), shape.id);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => {
    const grid = document.querySelector('#st-frame')?.contentDocument?.querySelector('.bk-guide-grid');
    const r = grid?.getBoundingClientRect(), controls = document.querySelector('#st-guide-tools')?.getBoundingClientRect();
    const mark = document.querySelector('#st-mark').getBoundingClientRect();
    return r?.width > 125 && r.x >= 0 && r.right <= innerWidth && controls?.width > 0 && controls.right <= innerWidth
      && mark.width === 0;
  });
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForFunction(() => {
    const paper = document.querySelector('#st-frame')?.contentDocument?.querySelector('.bk-page');
    return paper && Math.abs(paper.getBoundingClientRect().width - innerWidth) < 2;
  });
  await page.locator('#st-guide-close').tap();
  await guide.waitFor({ state: 'detached' });

  assert.equal(await draft.getAttribute('d'), draftStroke);
  assert.equal(await draft.count(), 1);
  assert.equal(await stage.locator('.bk-example-ink').count(), 0);
  await digit(400, five);
  const beforeScroll = await submitDraft('说说做法', null);
  await tapBox(questions[1].box);
  const paper = guide.locator('.bk-guide-paper text');
  await paper.nth(1).waitFor({ timeout: 45000 });
  assert.deepEqual(await paper.allTextContents(), ['白键　7 × 7 = 49（个）', '黑键　5 × 7 = 35（个）']);
  await shot('琴键');
  await page.locator('#st-guide-close').tap();
  await guide.waitFor({ state: 'detached' });
  const last = questions[0].explanation.targets['12'][0];
  await tapBox(last);
  await guide.locator('[data-region="76-格20"]').waitFor();
  assert.deepEqual(await guide.locator('[data-region]').allTextContents(), ['32']);
  const answer = guide.locator('[data-region="76-格20"]'), blankY = Number(await answer.getAttribute('y'));
  await page.locator('#st-guide-close').tap();
  await guide.waitFor({ state: 'detached' });
  await tapBox(cellBox, false);
  const stroke = await writeAnswer();
  assert.deepEqual(heard, new Set(questions.slice(0, 3).map(q => q.id)));

  // 配音不可用时字幕仍走完。再讲写过的格，示范放在手写字上面，两份内容各自保留。
  let unavailable = 0;
  await page.route(/\/api\/kid\/textbook\/read\?/, route => { unavailable++; return route.fulfill({ status: 503, body: '' }); });
  await tapBox(shape.explanation.grids.右图.box);
  await stage.locator('.bk-guide[data-step="' + (start + 1) + '"]').waitFor();
  assert.ok((await page.locator('#cv-cap').innerText()).includes('转'));
  const silent = await ask('切拼旋转中');
  assert.ok(silent.includes('切下的整块正在转动') && silent.includes('这一步只显示字幕。') && !silent.includes('的完整备课讲稿'), silent);
  await page.locator('#st-guide-close').tap();
  await guide.waitFor({ state: 'detached' });
  // 只留题下的草稿在窗里，按住老师签时仍要交出同一张完整的题图。
  await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: 280 });
  assert.ok((await stage.locator('.bk-strip-bg').boundingBox()).y < 80);
  const closed = await ask('收起后追问', true);
  assert.ok(closed.includes('孩子已收起讲解。') && closed.includes('收起前的字幕') && !closed.includes('的完整备课讲稿'));
  await tapBox(last);
  await answer.waitFor();
  assert.ok(Number(await answer.getAttribute('y')) < blankY);
  assert.equal(await ink.getAttribute('d'), stroke);
  await tapBox(questions[0].explanation.targets['11'][0]);
  await page.locator('#st-pp.on').waitFor();
  await page.locator('#st-pp:not(.on)').waitFor();
  const silentEnd = await page.evaluate(() => window.guideTrace.filter(e => e[0] === 'guided').at(-1));
  assert.deepEqual(silentEnd, ['guided', '81.' + questions[0].id + '/' + questions[0].explanation.methods[0].steps.findIndex(s => s.hit === '11'), 'example', true, questions[0].explanation.methods[0].id], '无声字幕走完才报完成');
  for (const q of questions.slice(1)) {
    if (q === questions[3]) {
      assert.equal(await page.locator('#st-nx').isVisible(), false, '三图讲解不留容易误跳的下一题');
      await tapBox([108,610,108,610]);
    } else await page.locator('#st-nx').tap();
    await stage.locator('.bk-guide[data-zone="' + q.id + '"]').waitFor();
  }
  await guide.locator('.bk-guide-jump').waitFor();
  const closeGuide = async () => {
    await page.locator('#st-guide-close').tap();
    await guide.waitFor({ state: 'detached' });
    await fold();
  };
  // 窗正中停在这一页，按「学到这儿」夹书签；「放错了」撤回，再夹一次。
  const markHere = async (printed) => {
    const off = () => page.evaluate(({ index }) => {
      const frame = document.querySelector('#st-frame'), offset = frame.getBoundingClientRect();
      const sheets = [...frame.contentDocument.querySelectorAll('canvas.bk-page')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
      const r = sheets[index].getBoundingClientRect();
      return r.y + r.height / 2 - offset.height / 2;
    }, { index });
    for (let attempt = 0; attempt < 5; attempt++) {
      const dy = await off();
      if (Math.abs(dy) < 40) break;
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: dy });
    }
    const mark = page.locator('#st-mark'), ribbon = stage.locator('.bk-ribbon');
    await mark.waitFor();
    await mark.tap();
    await ribbon.waitFor();
    await stage.locator('.bk-rb-undo').tap();
    await ribbon.waitFor({ state: 'detached' });
    await mark.tap();
    await ribbon.waitFor();
    await page.waitForFunction(() => document.querySelector('#st-mark').classList.contains('on'));
    await mark.tap();
    await stage.locator('.bk-rb-tip').filter({ hasText: '第 ' + printed + ' 页' }).waitFor();
  };
  await closeGuide();
  // 从第五单元点印在 PDF 上的题号或栏目图标，跨页打开图中的小题。
  await page.setViewportSize({ width: 744, height: 1133 });
  const taps = [
    [73, ['73-4',130,338]], [74, ['74-1.1',108,136], ['74-1.2',108,233], ['74-1.3',108,444], ['74-2',122,679]],
    [75, ['75-1',130,75], ['75-2',132,732]],
    [76, ['76-1.1',108,156], ['76-1.2',108,290], ['76-1.3',108,450], ['76-1.4',108,610], ['76-1.5',108,803]],
    [77, ['77-1',130,75]],
    [78, ['78-1.1',108,136], ['78-1.2',108,327], ['78-2',123,478]],
    [79, ['79-1.1',116,158], ['79-1.2',116,350], ['79-1.3',116,651], ['79-1.4',116,792]],
    [80, ['80-1.1',108,67], ['80-1.2',108,243], ['80-1.3',108,416], ['80-1.4',108,553], ['80-1.5',108,618]],
    [81, ['81-2',131,157], ['81-3.1',116,458], ['81-3.2',116,638], ['81-3.3',116,839]],
    [82, ['82-1',122,76], ['82-2.1',108,337], ['82-2.2',108,458], ['82-3',122,640]],
    [83, ['83-1',131,86]]
  ];
  const tapped = new Set();
  // 备选讲稿可能少了几道小问。每次由同一个原图触点起步，在两套讲稿里分别找到这个小问。
  const swap = async (id, hit) => {
    let script;
    walkZones(material.find(p => p.page === pages[index].n).zones, z => { if (z.id === id) script = z.explanation; });
    const [first, other] = script.methods;
    const origin = first.steps.findIndex(s => s.hit === hit), from = other.steps.findIndex(s => s.hit === hit);
    assert.ok(origin > 0 && from >= 0 && from !== origin);
    await tapBox(script.targets[hit][0]);
    for (const [i, [method, start]] of [[first, origin], [other, from], [first, origin]].entries()) {
      if (i) await page.locator('#st-guide-other').tap();
      await stage.locator('.bk-guide[data-zone="' + id + '"][data-method="' + method.id + '"][data-from="' + start + '"]').waitFor({ timeout: 6000 });
      await page.locator('#st-pp.on').waitFor();
      const event = await page.evaluate(() => window.guideTrace.filter(e => e[0] === 'guided').at(-1));
      assert.deepEqual(event, ['guided', pages[index].n + '.' + id + '/' + origin, 'example', false, method.id], hit + ' 换法仍报原小问');
      if (method === other && out) {
        await page.waitForFunction(() => getComputedStyle(document.querySelector('#cv-cap')).opacity === '1');
        await shot(hit + '-' + method.id);
      }
    }
    await closeGuide();
  };
  for (const [printed, ...zones] of taps) {
    index = pages.findIndex(p => p.n === printed + 5);
    assert.ok(index >= 0);
    aspect = pages[index].h / pages[index].w;
    for (const [id,x,y] of zones) {
      await tapBox([x,y,x,y], false);
      if (id === shape.id) await stage.locator('.bk-grid-options').tap({ timeout: 6000 });
      await stage.locator('.bk-explain').waitFor({ timeout: 6000 });
      assert.equal(await stage.locator('.bk-hint').isVisible(), true, id + ' 起点有提示');
      assert.equal(await guide.count(), 0, id + ' 点题先试做');
      await stage.locator('.bk-explain').tap();
      await stage.locator('.bk-guide[data-zone="' + id + '"]').waitFor({timeout: 8000});
      tapped.add(id);
      if (id === '77-1') {
        assert.equal(await guide.locator('.bk-guide-printed').count(), 1);
        assert.equal(await guide.locator('.bk-guide-tint').count(), 0, '书上已印红的第一朵只圈出位置');
      }
      if (['76-1.3', '77-1', '81-2'].includes(id)) assert.equal(await page.locator('#st-guide-other').isVisible(), false, id + ' 起点没有别的讲法');
      if (id === '80-1.4' || id === '83-1') {
        await page.locator('#st-guide-other').tap();
        const method = id === '80-1.4' ? '分成两份' : '一舱换两辆';
        await stage.locator('.bk-guide[data-method="' + method + '"][data-from="0"]').waitFor({ timeout: 6000 });
      }
      await closeGuide();
    }
    if (printed === 77) await swap('77-1', '七个九');
    if (printed === 81) await swap('81-2', '五十六除以七');
    if (printed === 75) await markHere(printed);
    if (printed === 74) {
      await tapBox([825,614,825,614]);
      await guide.locator('.bk-guide-link').waitFor();
      assert.equal(await guide.locator('.bk-guide-link').count(), 1);
      await shot('荷叶连线');
      await closeGuide();
    }
  }
  assert.equal(tapped.size, 34);
  // 第83页例题在原书上印着完整解法。先做和提示都只露到两条线段图，打开讲解才可以露出下面的算式。
  const bottomOf = selector => stage.locator(selector).evaluate((el, { index, aspect }) => {
    const sheets = [...el.ownerDocument.querySelectorAll('canvas.bk-page')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
    const r = sheets[index].getBoundingClientRect();
    return Math.round((el.getBoundingClientRect().y - r.y) * 1000 / (r.width * aspect));
  }, { index, aspect });
  await tapBox([131,86,131,86], false);
  await stage.locator('.bk-hint').waitFor();
  const bottom = await bottomOf('.bk-strip-bg');
  assert.ok(bottom >= 367 && bottom < 388, '纸顶在下图与分析解答之间，当前在千分之' + bottom);
  await shot('换车先试');
  await stage.locator('.bk-hint').tap();
  assert.ok(await bottomOf('.bk-example-bg') < 388);
  await closeGuide();
  // 书签夹在第75页，再读到第83页。下一轮同时收到读到的题和学校进度。
  await tapBox([642,357,642,357]);
  await stage.locator('.bk-guide[data-zone="83-1"][data-step="4"]').waitFor();
  assert.ok(await bottomOf('.bk-example-bg') >= 896);
  const cars = await ask('为什么要除以二', false, false);
  assert.match(cars, /课本第 83 页，PDF 第 88 张，例 6/u);
  assert.ok(cars.includes('为什么要除以二') && cars.includes('十二人里有几组两人') && cars.includes('的完整备课讲稿'), cars);
  assert.match(cars, /〈7～9的乘法口诀〉第75页（\d+月\d+日标记）。/u);
  // 书签还夹在第75页；窗正中是第83页，「学到这儿」是空心的。
  assert.equal(await stage.locator('.bk-ribbon').count(), 1);
  assert.ok(!(await page.locator('#st-mark').getAttribute('class'))?.includes('on'));
  // 同一册、同一道题、同样多的步骤，在孩子仍开着旧书页时换稿。
  const updated = JSON.parse(pack), parent = updated.content.pages.find(p => p.page === 81).zones[0];
  const newSay = '现在请看新版讲法。';
  parent.children[2].explanation.methods[0].steps[0].say = newSay;
  const counts = [1, 9, 16, 32];
  parent.explanation = { methods: counts.map(n => ({ id: '分组' + n, name: '分组' + n,
    steps: [{ say: '观察每一组的圆点。', groups: { each: n, from: n, to: n === 1 ? 1 : n - 1 }, paper: '看图数一数。' }] })) };
  const car = updated.content.pages.find(p => p.page === 88).zones.find(z => z.id === '83-1');
  car.explanation.methods[0].steps[4].say = '这句话只会出现在下一版。';
  updated.content.revision++; updated.sha256 = jsonDigest(updated.content);
  const install = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(updated) });
  assert.equal(install.status, 200, await install.text());
  await tapBox([642,357,642,357]);
  await stage.locator('.bk-guide[data-zone="83-1"][data-step="4"]').waitFor();
  const afterUpdate = await ask('安装新版后追问旧讲法', false, false);
  assert.match(afterUpdate, /课本第 83 页，PDF 第 88 张/u);
  assert.ok(!afterUpdate.includes('这句话只会出现在下一版。'));
  assert.match(voiceUrl.searchParams.get('revision') ?? '', /^[0-9a-f]{16}$/);
  assert.ok(voiceUrl.searchParams.get('generation'), '播放绑定安装时生效的版本');
  assert.equal((await fetch(voiceUrl)).status, 200);
  const staleAudio = new URL(voiceUrl); staleAudio.searchParams.set('audio', '1');
  assert.equal((await fetch(staleAudio)).status, 200);
  staleAudio.searchParams.delete('revision');
  assert.equal((await fetch(staleAudio)).status, 409);
  linesUrl.searchParams.delete('summary');
  const fresh = await (await fetch(linesUrl)).json();
  assert.notEqual(fresh.revision, voiceUrl.searchParams.get('revision'));
  const units = bookReadTexts(fresh.pages, zoneBlocks(fresh.pages, fresh.zones, 'math'), 'math');
  const k = units.findIndex(u => u.guide?.id === shape.id);
  assert.equal(units[k].guide.script.methods[0].steps[0].say, newSay);
  const freshVoice = new URL(voiceUrl);
  freshVoice.searchParams.delete('clip'); freshVoice.searchParams.delete('from');
  for (const [key, val] of Object.entries({ unit: k, guide: shape.id, method: methods[0].id, revision: fresh.revision, generation: fresh.generation })) freshVoice.searchParams.set(key, val);
  const timing = await (await fetch(freshVoice)).json();
  assert.equal(timing.times[0].length, methods[0].steps.length);
  await page.locator('#st-x').tap();
  await page.locator('#stage.on').waitFor({ state: 'hidden' });
  // 只撤下临时家庭的假 key。首页、目录、原页点播和白纸走真实服务与触屏。
  const keyFile = join(temp, 'service', '.config', 'cotutor', 'bailian.json');
  renameSync(keyFile, keyFile + '.held');
  assert.equal((await (await fetch(service.base + '/api/kid/home')).json()).ready, false);
  let sockets = 0, speechRequests = 0;
  page.on('websocket', ws => { if (ws.url().includes('/api/live/')) sockets++; });
  page.on('request', req => { if (req.url().includes('/api/kid/textbook/read?')) speechRequests++; });
  await page.reload();
  await page.locator('body.gated.local-books').waitFor();
  await page.locator('#tabs .tab[data-tutor="math-tutor"]').tap();
  assert.ok(await page.locator('.pc.front [data-entry]:not([data-local-book])').evaluateAll(els => els.length > 0 && els.every(e => e.inert)));
  const localLayer = page.waitForResponse(r => r.url().includes('/api/kid/textbook/lines?') && r.ok());
  await page.locator(tile).tap(); await localLayer;
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  index = fresh.pages.findIndex(p => p.n === 81); aspect = fresh.pages[index].h / fresh.pages[index].w;
  await ink.waitFor({ state: 'attached', timeout: 6000 });
  assert.equal(await ink.getAttribute('d'), stroke, '书写格跨话题保留');
  await tapBox(shape.explanation.grids.右图.box);
  await guide.locator('.bk-guide-cut').waitFor({ state: 'attached' });
  await page.locator('#cv-cap.on').waitFor();
  assert.equal(await guide.getAttribute('data-zone'), shape.id);
  assert.equal(await page.locator('#cv-hold').isVisible(), false);
  await closeGuide();
  await tapBox([250,98,250,98]);
  await stage.locator('.bk-guide[data-zone="' + parent.id + '"]').waitFor();
  for (const n of counts) {
    if (n > 1) await page.locator('#st-guide-other').tap();
    const frame = stage.locator('.bk-guide[data-method="分组' + n + '"]');
    await frame.waitFor();
    const sizes = await frame.evaluate(root => {
      const group = root.querySelector('.bk-guide-groups'), strip = group.firstElementChild.getBBox();
      const items = [...group.querySelectorAll(':scope > g')], paper = root.querySelector('.bk-guide-paper rect').getBBox();
      const fits = (inner, outer) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
      return { cards: items.length, dots: items[0].querySelectorAll('circle').length, removed: group.querySelectorAll('line').length,
        fits: items.every(card => { const box = card.querySelector('rect').getBBox(); return fits(box, strip) && [...card.querySelectorAll('circle')].every(dot => fits(dot.getBBox(), box)); }),
        separate: paper.y >= strip.y + strip.height, rows: new Set(items.map(card => card.querySelector('rect').getBBox().y)).size };
    });
    assert.deepEqual({ ...sizes, rows: undefined }, { cards: n, dots: n, removed: n > 1 ? 1 : 0, fits: true, separate: true, rows: undefined });
    if (n >= 16) assert.ok(sizes.rows > 1);
  }
  await closeGuide();
  const turned = page.waitForResponse(r => r.url().includes('/api/kid/textbook/board?') && r.request().postDataJSON()?.title === '目录');
  await page.locator('#st-toc').tap();
  assert.equal((await (await turned).json()).saved, true);
  assert.equal(speechRequests, 0); assert.equal(sockets, 0);
  renameSync(keyFile + '.held', keyFile);
  await page.locator('body:not(.gated) #cv-hold').waitFor();
  assert.ok(sockets > 0);
  await page.locator('#st-x').tap();
  assert.ok(unavailable > 0);
  assert.deepEqual(failures, []);
  console.log(engine + ' 通过。先动笔、题干滚出窗后交整题、交题建议提示与讲解、再动笔收回建议、口头追问、提示停点、安静退出后找回笔迹、收起讲解回到草稿、十一页三十四处点题和提示入口、五题换法、七个九与五十六除以七换法保持小问、连线和花瓣、跨页播放、原格切拼、琴键板书、手写保留、无声字幕与两道题的定格追问，换稿配音、停用百炼后翻书点题、嵌套题区和分组边界。');
}
