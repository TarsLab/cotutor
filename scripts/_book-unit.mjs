/** 统编语文二上逐单元的原件探针共用。临时家庭只接本机静音替身，正文、题边按钮和提示都从孩子页触发。 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { cellDesk, closeDesk } from './_cell-desk.mjs';
import { lessonName } from '../src/chalk/index.ts';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { LOUD, QUIET_ARGS } from './_quiet.mjs';

const { values: { pdf, browser: engine, out } } = parseArgs({ options: {
  pdf: { type:'string' }, browser: { type:'string', default:'webkit' }, out: { type:'string' },
} });
if (!pdf || !process.env.PLAYWRIGHT_CORE || !['webkit','chromium'].includes(engine) || LOUD)
  throw new Error('需要 --pdf 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium，只支持静音');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const tablet = { width:1024, height:768 }, phone = { width:390, height:844 };

export async function probeUnit(unit, chapters, transcript, test) {
  const pack = readFileSync(new URL('../grades/grade-2/textbooks/统编语文二上-' + unit + '.zones.json', import.meta.url), 'utf8');
  const { content: material, sha256 } = JSON.parse(pack);
  // 一册里可能有两课都叫《古诗二首》。按孩子页上的完整标题匹配目录。
  const catalog = title => material.lessons.find(l => lessonName(material.lessons, l) === title);
  console.log(engine, unit, sha256);
  const service = await pageService(probeDir('cotutor-unit-'), { sandbox:true, chineseTextbook:resolve(pdf), transcript, audioMs:180 });
  let browser, page;
  async function shot(name) {
    if (!out || !page) return;
    mkdirSync(out, { recursive:true });
    await page.screenshot({ path:join(out, engine + '-' + name + '.png') });
  }
  try {
    const imported = await fetch(service.base + '/api/parent/books/import', {
      method:'POST', headers:{ 'content-type':'application/json' }, body:pack,
    });
    assert.equal(imported.status, 200, await imported.text());
    browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath:process.env.CHROME_BIN, args:QUIET_ARGS } : {});
    page = await browser.newPage({ viewport:tablet, isMobile:true, hasTouch:true, reducedMotion:'reduce', serviceWorkers:'block' });
    page.setDefaultTimeout(15000);
    const errors = [], reads = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    const timing = r => {
      const u = new URL(r.url());
      return u.pathname === '/api/kid/textbook/read' && !u.searchParams.has('audio');
    };
    page.on('response', r => {
      if (timing(r)) reads.push([...new URL(r.url()).searchParams]);
      if (r.url().includes('/api/kid/textbook/') && r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    await page.addInitScript(() => {
      if (window !== window.top) return;
      localStorage.setItem('kid-mic-ok','1');
      // 打字交给本机通话替身。即使浏览器请求麦克风也只给空轨道。
      MediaDevices.prototype.getUserMedia = async () => new MediaStream();
      window.parts = [];
      addEventListener('message', ({data}) => {
        if (data?.source === 'cotutor-stage' && data.type === 'readParts') window.parts.push(data);
      });
      // 三倍速走完静音 WAV，保留真实的媒体时钟、字幕推进和 ended。只加速教材，不改老师或应用的倍速选择。
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (/\/api\/kid\/(textbook\/read\?|reading\/)/.test(this.src)) this.playbackRate = 3;
        return play.call(this);
      };
    });
    const stage = page.frameLocator('#st-frame'), entries = stage.locator('.bk-guide-entry');
    const guide = stage.locator('.bk-guide'), close = page.locator('#st-guide-close'), hold = page.locator('#cv-hold');
    let lesson, sheets, info;
    async function enter(index, click) {
      lesson = chapters[index];
      const previous = await page.evaluate(() => window.parts.length);
      const [response] = await Promise.all([page.waitForResponse(r => r.ok() && r.url().includes('/api/kid/textbook/lines?')), click()]);
      const data = await response.json();
      sheets = data.pages;
      // 临时家庭的书签固定在语文园地一。第二单元开门时，先等这课准备好再进目录。
      if (!lesson) {
        assert.equal(index, -1);
        await stage.locator('.bk-board[data-phase="ready"]').waitFor();
        return;
      }
      assert.equal(sheets[0].n, catalog(lesson.title).pages[0]);
      assert.doesNotMatch(JSON.stringify(data.zones), /"teacher"|"prep"|"cues"/);
      // 葡萄沟和园地四恰好都有七块。先等新课的第一条消息，全部走完后再核对每一次重发。
      await page.waitForFunction(({ previous, title }) => document.querySelector('#st-ttl')?.textContent === title &&
        window.parts.length > previous && window.parts.at(-1).page.endsWith('#' + title), { previous, title:lesson.title });
      const last = await page.evaluate(() => window.parts.at(-1));
      assert.deepEqual(last.parts, lesson.parts, lesson.title + '的朗读和讲解块');
      info = last.info;
      assert.deepEqual(info.flatMap(p => p.guide?.id ?? []), lesson.guides);
      await stage.locator('.bk-board[data-phase="ready"]').waitFor();
      await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
      assert.equal(await page.locator('#st-ttl').textContent(), lesson.title);
      assert.equal(await entries.count(), lesson.guides.length);
      assert.equal(await guide.count(), 0);
    }
    const next = index => enter(index, () => page.locator('#st-next').tap());
    // 页宽和未裁掉页脚前的高，都是从实际 PDF 取。只用画布的宽换算原件坐标。
    const point = (index, x, y) => page.evaluate(({ index, x, y, aspect }) => {
      const frame = document.querySelector('#st-frame'), off = frame.getBoundingClientRect();
      const pages = [...frame.contentDocument.querySelectorAll('canvas.bk-page')].sort((a,b) => parseFloat(a.style.top) - parseFloat(b.style.top));
      const r = pages[index].getBoundingClientRect();
      return [off.x + r.left + r.width*x/1000, off.y + r.top + r.width*y*aspect/1000];
    }, { index, x, y, aspect:sheets[0].h/sheets[0].w });
    const center = async y => {
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY:y - page.viewportSize().height * .4 });
      await page.waitForTimeout(300);
    };
    async function read(click, unit = null, zone = null, method = null, clip = null) {
      const [r] = await Promise.all([page.waitForResponse(timing), click()]);
      assert.equal(r.status(), 200, r.url());
      const p = new URL(r.url()).searchParams;
      assert.deepEqual(['unit','guide','method','clip','from'].map(k => p.get(k)), [unit === null ? null : String(unit),zone,method,clip,clip ? '0' : null]);
      return (await r.json()).times.map(t => t.length);
    }
    // 单字和一行短末段在三倍速下可能只亮不到一秒，按动画帧检查，避免轮询越过整截。
    const waitForSay = prefix => page.waitForFunction(prefix => {
      const g = document.querySelector('#st-frame').contentDocument.querySelector('.bk-say g:not(.bk-gone)[data-say^="' + prefix + '."]');
      const box = g?.getBoundingClientRect();
      return box?.width > 0 && box.height > 0 && getComputedStyle(g).visibility === 'visible';
    }, prefix, { timeout:90000 });
    /** 正在念的这一截在铺开的第几页 */
    const sayPage = prefix => page.evaluate(prefix => {
      const doc = document.querySelector('#st-frame').contentDocument;
      const r = doc.querySelector('.bk-say g:not(.bk-gone)[data-say^="' + prefix + '."]').getBoundingClientRect();
      const pages = [...doc.querySelectorAll('canvas.bk-page')].map(c => c.getBoundingClientRect()).sort((a,b) => a.top - b.top);
      return pages.findIndex(p => r.top + r.height / 2 < p.bottom);
    }, prefix);
    /** 念到停下来：读完了收掉底色，或停在 also 这一态 */
    const rest = also => page.waitForFunction(also => {
      const now = document.querySelector('#cv-hold').dataset.reader;
      return now === also || now === '朗读' && !document.querySelector('#st-frame').contentDocument.querySelector('.bk-say g:not(.bk-gone)');
    }, also, { timeout:90000 });
    /** 园地一题停着点一句，只读这一句。再按「接着读」，读到本题末尾收掉底色 */
    async function readOn(unit, during = () => {}) {
      await waitForSay(unit);
      await rest('接着读');
      assert.equal(await guide.count(), 0);
      if (await hold.getAttribute('data-reader') === '接着读') {
        await hold.tap();
        await page.locator('#st-reader').getByRole('button', { name:'接着读' }).tap();
        await page.locator('#cv-hold[data-reader="朗读中"]').waitFor();
        await during();
      }
      await rest();
      assert.equal(await guide.count(), 0);
      // 气泡还开着，下一下点书会先把它收起
      const reader = page.locator('#st-reader');
      if (await reader.isVisible()) await hold.tap();
      await reader.waitFor({ state:'hidden' });
    }
    async function readStory() {
      const { title, parts } = lesson;
      // 合篇的正题在外层，单首的题名和署名在同一子块。只点篇题第一行。
      const zones = material.pages.find(p => p.page === sheets[0].n).zones;
      const heading = lesson.heading
        ? zones.flatMap(z => z.children ?? []).find(z => z.id === lesson.heading)
        : zones.find(z => z.kind === 'title');
      const head = lesson.heading ? heading.rows[0] : heading.box;
      const touch = () => point(0, (head[0]+head[2])/2, (head[1]+head[3])/2);
      await center((await touch())[1]);
      await page.touchscreen.tap(...await touch());
      const start = page.locator('#reader-play[aria-label="从头读"]');
      await start.waitFor();
      assert.equal(await page.locator('#reader-prev').isDisabled(), true);
      await shot(title + '-题名');
      const before = reads.length;
      const times = await read(() => start.tap());
      assert.deepEqual(times, parts.filter(Boolean), title + '只合成题名和正文');
      await page.locator('#cv-hold[data-reader="朗读中"]').waitFor();
      await waitForSay(0);
      await waitForSay(times.length - 1);
      await shot(title + '-末段');
      await page.locator('#reader-again').waitFor();
      assert.equal(await page.locator('#reader-next').isVisible(), false);
      assert.equal(await guide.count(), 0);
      assert.equal(reads.length, before + 1);
      await shot(title + '-读完');
      await hold.tap();
      await page.locator('#st-reader').waitFor({ state:'hidden' });
      console.log(engine, title, '题名到篇末通过');
    }
    const resize = async size => { await page.setViewportSize(size); await page.waitForTimeout(450); };
    const dismiss = async () => { await close.tap(); await guide.waitFor({state:'detached'}); };
    async function entry(id) {
      // 同页入口按触区面积排序，与朗读编号不同。按照读屏报出的题名来点。
      const label = info.find(p => p.guide?.id === id).label;
      const el = stage.getByRole('button', { name:'讲一讲，' + label, exact:true });
      await el.waitFor({state:'attached'});
      const r = await el.boundingBox();
      await center(r.y + r.height/2);
      await shot(id + '-题边');
      return el;
    }
    async function invite(id, method, message = transcript) {
      await entry(id);
      const before = reads.length;
      // 打字走本机通话替身。换了问题也要换本轮转写，以免老师仍收到第一道题。
      if (message !== transcript) await service.enqueueTranscript(message);
      await page.locator('#cv-type').tap();
      await page.locator('#typed').fill(message);
      await page.locator('#go').tap();
      const choice = page.locator('#st-choice');
      await choice.waitFor();
      assert.deepEqual(await choice.locator('.bubble-action').allTextContents(), ['给点提示']);
      assert.equal(reads.length, before, '孩子点之前不播放');
      await shot(id + '-老师提示');
      await show(id, method, choice.getByRole('button',{name:'给点提示'}), 'hint');
    }
    async function writeCell(index, x, y, cell) {
      await page.touchscreen.tap(...await point(index, x, y));
      const pad = cellDesk(stage);
      await pad.waitFor();
      const rect = await pad.boundingBox();
      await page.mouse.move(rect.x + rect.width*.35,rect.y + rect.height*.3);
      await page.mouse.down();
      await page.mouse.move(rect.x + rect.width*.65,rect.y + rect.height*.7,{steps:4});
      await page.mouse.up();
      const ink = stage.locator('.bk-cells [data-cell="' + cell + '"]');
      await ink.waitFor({state:'attached'});
      const stroke = await ink.getAttribute('d');
      assert.ok(stroke);
      await closeDesk(page, stage);
      return async () => assert.equal(await ink.getAttribute('d'), stroke);
    }
    async function show(id, method, button, clip = 'part', checkStep) {
      const unit = info.findIndex(p => p.guide?.id === id);
      assert.ok(unit >= 0);
      const index = sheets.findIndex(p => p.n === info[unit].guide.page);
      const zones = material.pages.find(p => p.page === sheets[index].n).zones;
      const script = zones.flatMap(z => [z,...z.children ?? []]).find(z => z.id === id).explanation;
      const m = script.methods.find(t => t.id === method);
      const n = clip === 'hint' ? 2 : m.steps.length;
      assert.equal(clip === 'hint' ? m.steps[0].hintSteps : m.steps[0].partSteps, n);
      const before = reads.length;
      assert.deepEqual(await read(() => button.tap(), unit, id, method, clip), [n]);
      const state = s => stage.locator('.bk-guide[data-zone="' + id + '"][data-method="' + method + '"][data-step="' + s + '"]');
      await state(0).waitFor({state:'attached'});
      await page.locator('#st-pp.on').waitFor();
      assert.equal(await stage.locator('.bk-guide-topic').count(), 0);
      await shot(method + '-' + clip + '-开头');
      if (checkStep) for (const [i, step] of m.steps.slice(0,n).entries()) {
        if (!step.sounds && !step.paper) continue;
        // 三倍速下单个词可能在两次定位轮询间播完，和正文末段一样逐帧等。
        await page.waitForFunction(i => document.querySelector('#st-frame').contentDocument
          .querySelector('.bk-guide')?.dataset.step === String(i), i);
        await checkStep({ index, guide, method, i, step });
      }
      await state(n - 1).waitFor({state:'attached',timeout:35000});
      await page.locator('#st-pp[data-s^=off]').waitFor();
      const cue = m.steps[n - 1];
      assert.equal(await page.locator('#cv-cap').textContent(), cue.caption ?? cue.say);
      assert.equal(await guide.getAttribute('data-step'), String(n-1));
      assert.equal(await guide.locator('.bk-guide-outline').count(), cue.outline ? script.targets[cue.outline].length : 0);
      assert.equal(await page.locator('#st-choice').isVisible(), false);
      assert.equal(reads.length, before + 1);
      await shot(method + '-' + clip + '-停点');
      // 园地五原来的多音字题没有单独取景，停下应看得见孩子刚选的一对词。
      const [x1,y1,x2,y2] = script.targets[m.fit ?? m.topic][0];
      const [left,top] = await point(index,x1,y1), [right,bottom] = await point(index,x2,y2);
      const cap = await page.locator('#cv-cap').boundingBox(), bar = await page.locator('#st-pp').boundingBox();
      const detail = JSON.stringify({id,method,left,top,right,bottom,cap,bar});
      assert.ok(left >= 0 && right <= page.viewportSize().width && top > bar.y + bar.height && bottom < cap.y, detail);
      // 长题的取景框右上角可能是留白。逐个检查指过的字和框是否会被第二排控制按钮挡住。
      for (const control of await page.locator('#st-guide-tools button:visible').all()) {
        const rect = await control.boundingBox();
        if (rect.x >= right || rect.y + rect.height <= top) continue;
        const keys = m.steps.slice(0,n).flatMap(s => [...(s.light ?? []), ...(s.tint ?? []), ...(s.outline ? [s.outline] : [])]);
        for (const key of new Set(keys)) for (const [x,y,u,v] of script.targets[key]) {
          const [l,t] = await point(index,x,y), [r,b] = await point(index,u,v);
          assert.ok(l >= rect.x + rect.width || r <= rect.x || t >= rect.y + rect.height || b <= rect.y, key + detail);
        }
      }
      const notes = m.steps.slice(0,n).flatMap(s => s.paper ? [s.paper] : []);
      if (clip === 'hint') assert.equal(notes.length, 0, '提示阶段不提前给出纸条');
      if (notes.length) {
        const paper = await guide.locator('.bk-guide-paper').boundingBox();
        assert.ok(paper && paper.y + paper.height < cap.y, detail);
        assert.equal(await guide.locator('.bk-guide-paper').textContent(), notes.join(''));
      } else assert.equal(await guide.locator('.bk-guide-paper').count(), 0);
    }
    await page.goto(service.base);
    await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
    await enter(chapters.findIndex(c => c.title === '语文园地一'), () => page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').tap());
    const {w,h} = sheets[0];
    async function fromToc(index) {
      await page.locator('#st-toc').tap();
      await page.locator('#st-toc').waitFor({state:'hidden'});
      await entries.first().waitFor({state:'detached'});
      await stage.locator('.bk-board[data-phase="ready"]').waitFor();
      await stage.locator('canvas.bk-page').nth(1).waitFor();
      const { n, box:[l,t,r,b] } = catalog(chapters[index].title).toc;
      const toc = () => point(material.toc.indexOf(n), 500*(l+r)/w, 500*(t+b)/h);
      await center((await toc())[1]);
      await enter(index, async () => page.touchscreen.tap(...await toc()));
    }
    await fromToc(0);
    await test({ engine, page, stage, material, next, fromToc, read, readOn, readStory, sayPage, waitForSay, entry, show, invite, dismiss,
      point, center, resize, tablet, phone, writeCell, shot });
    const messages = await page.evaluate(() => window.parts.map(({page,parts,info}) => ({
      page, parts, guides:info.flatMap(p => p.guide?.id ?? []),
    })));
    for (const m of messages) {
      const chapter = chapters.find(c => m.page.endsWith('#' + c.title));
      if (!chapter) continue;
      assert.deepEqual(m.parts, chapter.parts, '翻课和转屏不能把旧朗读块发到 ' + m.page);
      assert.deepEqual(m.guides, chapter.guides, '翻课和转屏不能把旧讲解发到 ' + m.page);
    }
    assert.deepEqual(errors, []);
    console.log(engine, unit, '全部通过');
  } catch (e) {
    await shot('排查');
    throw e;
  } finally {
    await browser?.close();
    await service.close();
  }
}
