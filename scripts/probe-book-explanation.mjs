#!/usr/bin/env node
/**
 * 用家庭原件在临时孩子端验数学课本的跟学与自己做，配音连本机测试端点。走书架导入、审稿页对照和数学课本。
 * PLAYWRIGHT_CORE=<装有 playwright-core 的目录> node scripts/probe-book-explanation.mjs --pdf <人教数学二上.pdf> --squares|--ink [--browser webkit|chromium] [--out <截图库>]
 * --squares 验第 76 页三幅图的逐步引导、原题手写、批改与题号勋章。加 --ink-http 验不接通话的课本入口。
 * --squares --ink-http --guide-audio --pack <带录音的 v4 文件> 在断网临时家庭安装后冷启，核对首听、重听及家长两种讲法的录音。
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
 * Chromium 可传 CHROME_BIN 指向本机浏览器。运行前先 pnpm run build:stage。
 */
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { previewLessonTools } from './_book-lesson-preview.mjs';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { cellDesk, closeDesk, deskInk } from './_cell-desk.mjs';
import { genericGridPack, prepareSquares, probeSquares } from './_book-squares.mjs';
import { watchGuideAudio, probeGuideMethods } from './_book-guide-audio.mjs';
import { watchPapers } from './_book-hand-in.mjs';
import { lessonAnswers, probeLesson } from './_book-lessons.mjs';
import { paperAnswers, probeLessonPage } from './_book-lesson-page.mjs';
import { bindBookActivities } from '../src/schema/book-activity.ts';
import { lessonActivities } from '../src/memory/textbook-activities.ts';
import { lessonLayout } from '../../cotutor-textbook-guides/tools/follow/book-activity-source.ts';
import { pageAnswers, probePage76 } from './_book-page76.mjs';
import { walkZones } from '../src/schema/zones.ts';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const file = opt('--pdf'), engine = opt('--browser') ?? 'webkit', out = opt('--out');
if (!file || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw new Error('需要 --pdf 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const squares = process.argv.includes('--squares');
const guideAudio = process.argv.includes('--guide-audio');
if (guideAudio && (!squares || !opt('--pack') || !process.argv.includes('--ink-http') ||
    ['--page76', '--lesson-page', '--live-brain', '--ink'].some(flag => process.argv.includes(flag))))
  throw new Error('随包录音仅用于第 76 页三图，请用 --squares --ink-http --guide-audio --pack <带录音的 v4 文件>');
const mathPage = Number(opt('--lesson-page')) || undefined;
const original = readFileSync(opt('--pack') ?? new URL('../tests/fixtures/math-2a-follow.zones.json', import.meta.url), 'utf8');
if (!squares && !process.argv.includes('--ink') && !process.argv.includes('--ink-http')) throw new Error('请选 --squares 或 --ink');
const pack = squares ? original : genericGridPack(original);
const { content: { pages: material, revision: packRevision, lessons }, audio } = JSON.parse(pack);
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
if (guideAudio && (!audio || !questions[2].explanation.audio)) throw new Error('讲稿包缺少第 76 页三图录音');
const temp = probeDir('cotutor-probe-math-book-');
const transcript = '老师，我这一步怎么想';
const service = await pageService(temp, { sandbox: true, mathTextbook: resolve(file), transcript, audioMs: 180, offlineOnly: guideAudio,
  mathPage, mathTitle, squareAnswers: wholePage ? paperAnswers(mathPage) : mathPage ? lessonAnswers(mathPage, material.find(p => p.page === mathPage + 5))
    : page76 ? pageAnswers.slice() : squares ? ['?', '31', '32', '32', '25'] : undefined });
let browser, checkImages, kidPage, checkAudio;
try {
  await probe();
  checkAudio?.();
  if (guideAudio) await probeGuideMethods(browser, service, basename(file), questions[2], audio, out);
} finally {
  // 交卷后重进会重新请求首页，等正在进行的本机请求完成再关页面。
  await kidPage?.unrouteAll({ behavior: 'wait' });
  await browser?.close();
  await service.close();
}
checkImages?.(service.squareImages);
async function reviewGuide() {
  // 同一份原页模拟只有前两步的上版，核对两版并排、待复核和退出对照后停的步。
  const review = await browser.newPage();
  // 单文件测试包只含脚本引用，审稿对照与孩子页按同一本书的绑定供件。
  if (squares) await previewLessonTools(review, material, activities);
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
  // 普通笔迹试验稿已去掉互动题和演示教具。配十第二步只有讲词与教具动作，空 SVG 组没有可见边界。
  await second.waitFor({ state: squares ? 'visible' : 'attached' });
  const cue = questions[2].explanation.methods.find(m => m.id === '配十').steps[1];
  const caption = cue.caption ?? cue.say;
  assert.equal(await review.locator('.steps .step.cur .say').innerText(), cue.say);
  const compare = review.getByRole('button', { name: '对照上版' });
  await compare.click();
  assert.equal(await review.locator('.side.before .cap-line').innerText(), '旧版第二步。');
  assert.equal(await review.locator('.side.now .cap-line').innerText(), caption);
  // 新稿可能也有「第二」，对照时这两个字留在共同部分，旧句要连同共同部分一起读。
  const changes = review.locator('.steps .step.cur .say');
  assert.match(await changes.locator('del').first().innerText(), /旧版/);
  assert.equal((await changes.locator('del, span').allTextContents()).join(''), '旧版第二步。');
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
  await review.close();
}
async function probe() {
  const imported = await fetch(service.base + '/api/parent/books/import', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: pack, ...(guideAudio && { redirect: 'error' }),
  });
  assert.equal(imported.status, 200, await imported.text());
  // 先重启再打开新浏览器，避免审稿预览或安装进程替孩子预热录音。
  if (guideAudio) await service.restartOffline();
  browser = await playwright[engine].launch(engine === 'chromium'
    ? { executablePath: process.env.CHROME_BIN, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--mute-audio', '--use-mock-keychain'] }
    : { executablePath: process.env.WEBKIT_BIN });
  if (!guideAudio) await reviewGuide();
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  kidPage = page;
  if (squares) {
    checkImages = watchPapers(page, engine, out);
    await previewLessonTools(page, material, activities);
    await prepareSquares(page);
    if (guideAudio) checkAudio = await watchGuideAudio(page, service, questions[2], audio);
  } else {
    // 写字这一项按没有独立批改的入口走，真实讲稿与题图保持不变。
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
          if (m.t === 'hold' || m.t === 'release') window.guideTrace.push([m.t, Boolean(m.body?.image)]);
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
  const failures = [];
  page.on('pageerror', e => failures.push(e.message));
  const stage = page.frameLocator('#st-frame');
  async function shot(label) {
    if (!out) return;
    mkdirSync(out, { recursive: true });
    await page.screenshot({ path: join(out, engine + '-' + label + '.png') });
  }
  let diagramHeight;
  async function speak(label, leftBox) {
    const count = await page.evaluate(() => window.guideTurns.length);
    const button = await page.locator('#cv-hold').boundingBox();
    await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2);
    const before = await page.evaluate(() => window.guideBytes);
    await page.mouse.down();
    try {
      await page.waitForFunction(n => window.guideBytes >= n + 19200, before, { timeout: 9000 });
      if (squares && label === '累计停顿') {
        const held = stage.locator('.bk-square-lesson[data-paused="true"][data-phase="count"][data-row="2"]');
        await held.waitFor({ timeout: 1500 });
        await page.waitForTimeout(1100);
        assert.equal(await held.count(), 1, '按住提问时累计数不往下走');
      }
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
      // 累计停顿只附左图，答卷出现后的附图在其下拼接整卷，高度随排版变化。
      if (label === '累计停顿') diagramHeight = (await loadImage(readFileSync(image))).height;
      if (label === '左图') {
        const img = await loadImage(readFileSync(image));
        assert.ok(diagramHeight && img.height > diagramHeight, '追问附图须在原图下方附上作答区');
        const ctx = createCanvas(img.width, img.height).getContext('2d');
        ctx.drawImage(img, 0, 0);
        const width = img.width - 40, height = img.height - diagramHeight;
        for (let row = 0; row < 4; row++) for (let col = 0; col < 8; col++) {
          const x = 20 + width * (col + .5) / 8, y = 20 + (diagramHeight - 40) * (row + .5) / 4;
          const [r, g, b] = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
          assert.ok(b > 190 && g > 165 && b - r > 25, `追问附图缺少第${row + 1}排第${col + 1}格`);
        }
        // 刚交过同一空，沿用整卷千分比格位。避开印刷括号、底线，在格内分别找“3”和“1”的原笔。
        const [l, t, r, b] = leftBox;
        const w = (r - l) * width / 1000, h = (b - t) * height / 1000;
        const y = diagramHeight - 12 + t * height / 1000;
        for (const start of [.08, .55]) {
          const x = 20 + l * width / 1000 + start * w;
          const pixels = ctx.getImageData(Math.round(x), Math.round(y + h * .1), Math.floor(w * .38), Math.floor(h * .8)).data;
          assert.ok(pixels.some((v, i) => !(i % 4) && v < 80), '追问附图须包含当前写字格两位数的原笔');
        }
      }
    }
    return { run, root };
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
  async function bookPoint(box) {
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
  async function tapBox(box) {
    const pos = await bookPoint(box);
    await page.touchscreen.tap(pos.x, pos.y);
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
  const pad = cellDesk(stage), ink = stage.locator('.bk-cells [data-cell="81.76-格20"]');
  async function writeAnswer() {
    await pad.waitFor();
    const r = await pad.boundingBox();
    await page.mouse.move(r.x + .4 * r.width, r.y + .3 * r.height);
    await page.mouse.down();
    await page.mouse.move(r.x + .6 * r.width, r.y + .7 * r.height, { steps: 4 });
    await page.mouse.up();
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
    await tapBox(cellBox);
    allowMaterial.resolve();
    const stroke = await writeAnswer();
    if (!inkHttp) {
      // 有讲解却没有跟学入口的题，点题干只读这一题，不弹纸也不开跟学。
      await closeDesk(page, stage);
      const [l, t, r] = questions[2].box;
      await tapBox([l, t, r, t + 30]);
      await stage.locator('.bk-say rect').first().waitFor({ state: 'attached', timeout: 9000 });
      assert.equal(await stage.locator('.bk-square-lesson, .bk-page-guide, .bk-page-pad, .bk-cell-desk, .bk-strip-bg').count(), 0);
      await shot('没有跟学的题只听');
    }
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
    if (inkHttp) assert.equal(saves, 2, '写的一笔临时失败只补投一次，落盘后再进门');
    assert.ok(await page.evaluate(() => window.firstCellPaper), '不能先在白纸上孤零零地出现笔画');
    await shot('重进课本');
    await page.setViewportSize({ width: 768, height: 1024 });
    await tapBox(cellBox);
    await pad.waitFor();
    const original = await deskInk(stage).last().getAttribute('d');
    await closeDesk(page, stage);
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
    await tapBox(cellBox);
    await page.waitForTimeout(400); // 越过轻点等待双击的 280 ms，确保真的处理了这一下。
    assert.equal(await pad.count(), 0, '不能用空白板盖掉没取到的答案');
    release.resolve();
    await pad.waitFor();
    assert.equal(await deskInk(stage).last().getAttribute('d'), original, '旧笔到达后应打开刚才点的格，保留原笔画');
    assert.equal(await ink.getAttribute('d'), stroke);
    assert.deepEqual(failures, []);
    console.log(engine, '第 76 页书上写字，存下、重进首帧、转屏、翻课重取和等候点格通过');
    return;
  }
  const run = page76 ? probePage76 : probeSquares;
  return run({ speak: inkHttp ? undefined : speak, page, stage, questions, shape: questions[2], tapBox, allowMaterial, dragGrid, shot, tile, failures, engine });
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
}
