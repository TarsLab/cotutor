#!/usr/bin/env node
/**
 * 用本机原件在临时家庭从首页、目录进入课文。真实操作点读和从头读，边播边对照音频进度、原页坐标与服务端读完回执。
 * PLAYWRIGHT_MODULE=<playwright/index.mjs> node scripts/probe-tongbian-read.mjs [二上 ...]
 * 默认每册验一课。--writing 验写字表漏框，--vertical 验竖排字和被误识别的格遮住的字。
 * --cloud 仅对所选样课调用本机配置的真实云端配音（可能计费）。按内容缓存，浏览器对照语音字表和分块验收。
 * --cloud --spots 对曾经漏读、错位的句子逐一重新点读。
 * --cache-only 只读已存的云端音频和字表，缺缓存退出 2。须指定独立结果目录 COTUTOR_READ_OUT。
 * 可用 COTUTOR_READ_LIBRARY 指定教材库，默认读取同级 cotutor-textbook。
 * --silent 只用于时序调试，不计入有声实测。
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { probeDir, spawn } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const catalogDir = process.env.COTUTOR_READ_LIBRARY || fileURLToPath(new URL('../../cotutor-textbook/', import.meta.url));
const cacheOnly = process.argv.includes('--cache-only');
if (cacheOnly) assert.ok(process.env.COTUTOR_READ_OUT, '请指定本次朗读结果目录 COTUTOR_READ_OUT');
const cloud = cacheOnly || process.argv.includes('--cloud');
const home = process.env.HOME;
const cloudRoot = join(catalogDir, 'Screenshot/语文分块/云端实测');
const out = process.env.COTUTOR_READ_OUT || (cloud ? join(cloudRoot, '朗读') : join(catalogDir, 'Screenshot/语文分块/实测/朗读'));
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const save = (f, v) => writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
const hash = (v) => createHash('sha256').update(v).digest('hex');
const names = {
  一上: '秋天',
  一下: '端午粽',
  二上: '坐井观天',
  二下: '枫树上的喜鹊',
  三上: '司马光',
  三下: '守株待兔',
  四上: '现代诗二首',
  四下: '白桦',
  五上: '白鹭',
  五下: '自相矛盾',
  六上: '桥',
  六下: '匆匆',
};
const args = process.argv.slice(2),
  silent = args.includes('--silent');
const writing = args.includes('--writing'),
  vertical = args.includes('--vertical');
const writingItems = {
  三上: [
    [5, 0, '哦'],
    [14, 1, '亦'],
    [14, 2, '抹'],
    [14, 3, '宜'],
  ],
  四上: [
    [0, 0, '浩'],
    [0, 1, '崩'],
    [0, 2, '霎'],
    [0, 3, '余'],
    [15, 0, '煌'],
    [17, 1, '膊'],
    [18, 0, '撤'],
    [18, 1, '哄'],
  ],
  四下: [
    [10, 1, '伏'],
    [10, 2, '啼'],
    [15, 2, '劫'],
    [15, 3, '扒'],
    [15, 4, '尸'],
  ],
  五上: [
    [1, 1, '拐'],
    [13, 0, '迪'],
    [13, 1, '嫁'],
    [13, 2, '鲁'],
  ],
  五下: [
    [7, 0, '扳'],
    [7, 1, '腕'],
    [7, 2, '疤'],
    [7, 3, '监'],
    [7, 4, '侄'],
  ],
};
const verticalItems = { 一上: [42, 211, 254, '课'], 五上: [113, 592, 585, '喜'], 五下: [50, 792, 559, '玄'] };
const spotKeys = {
  一下: ['3.6'], 二上: ['6.2', '7.2', '7.4'],
  二下: ['1.5', '1.6', '5.9', '6.0', '6.1', '6.2', '7.2', '7.3', '8.1', '8.2', '8.3', '11.1', '11.2', '11.3'],
  四上: ['7.0'], 四下: ['2.2'], 五上: ['5.6', '5.7', '7.5'], 六下: ['1.8', '4.9'],
};
const spots = args.includes('--spots');
assert.ok(!spots || cloud);
assert.ok(!writing || !vertical);
assert.ok(!cloud || !(silent || writing || vertical));
assert.ok(!silent || !(writing || vertical));
const selected = args.filter((s) => !s.startsWith('--'));
if (!selected.length) selected.push(...Object.keys(spots ? spotKeys : writing ? writingItems : vertical ? verticalItems : names));
assert.ok(selected.every((s) => Object.hasOwn(names, s)));
if (!args.includes('--child')) {
  const failed = [], pending = [];
  async function job() {
    while (selected.length) {
      const s = selected.shift();
      const child = spawn(process.execPath, [process.argv[1], '--child', s, ...args.filter((a) => a.startsWith('--'))], {
        stdio: 'inherit',
      });
      const code = await new Promise((r) => child.once('exit', r));
      if (cacheOnly && code === 2) pending.push(s);
      else if (code !== 0) failed.push(s);
    }
  }
  const jobs = Number(process.env.READ_JOBS ?? 3);
  assert.ok(Number.isInteger(jobs) && jobs > 0);
  await Promise.all(Array.from({ length: Math.min(selected.length, jobs) }, job));
  if (pending.length) {
    console.error('缺少配音缓存', pending);
    process.exitCode = 2;
  }
  if (failed.length) {
    console.error('待复查', failed);
    process.exitCode = 1;
  }
} else {
  const slug = selected[0],
    title = writing ? '写字表' : names[slug],
    tmp = probeDir('cotutor-read-' + slug + '-');
  delete process.env.COTUTOR_WORKSPACE;
  process.env.HOME = process.env.USERPROFILE = tmp;
  const dir = join(out, spots ? '重点句' : silent ? '调试' : writing ? '写字表' : vertical ? '长按查字' : '实测', slug);
  mkdirSync(dir, { recursive: true });
  const log = (...x) => console.log(slug, title, ...x);
  const pick = json(join(catalogDir, 'books.json')).find(
    (b) => b.key === '小学/语文/统编版/' + slug[0] + '年级' + slug[1] + '册',
  );
  const pack = json(join(catalogDir, 'docs/分块清单.json')).books.find((p) => p.key === pick.key);
  const file = basename(pick.file);
  const errors = [],
    events = [],
    responses = [],
    metadata = [];
  let tts, teacher, fake, server, page, browser, ctx;
  const shot = (n) => page.screenshot({ path: join(dir, n + '.png'), timeout: 6000 });
  try {
    const { writeKeys } = await import('../tests/_keys.ts');
    writeKeys(tmp, { payg: 'local-probe', workspaceId: 'local-probe' });
    const { startFakeRealtime } = await import('../tests/_fake-realtime.ts');
    const { startFakeTeacher } = await import('../tests/_fake-teacher.ts');
    // 云端音频只能来自提前核对的选文。临时家庭未命中缓存就报错，不能用模拟声音代替。
    tts = cloud
      ? { url: 'http://127.0.0.1:1/', requests: [], close: async () => {} }
      : silent
      ? await (await import('../tests/_fake-tts.ts')).startFakeTts({ wav: 'silent' })
      : await (await import('./_tongbian-speech.mjs')).startTongbianSpeech();
    fake = await startFakeRealtime();
    teacher = await startFakeTeacher();
    process.env.COTUTOR_TTS_ENDPOINT = tts.url;
    process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
    process.env.COTUTOR_LIVE_ENDPOINT = fake.endpoint;
    const { initWorkspace } = await import('../src/app/cli/init.ts');
    const { loadWorkspace } = await import('../src/app/workspace.ts');
    const { createContext, createHandler } = await import('../src/app/http/app.ts');
    const { makeLiveUpgrade } = await import('../src/app/ws/route.ts');
    const { bookIndex } = await import('../src/memory/textbook-pdf.ts');
    const { bookZones } = await import('../src/memory/textbook-zones.ts');
    const { pageText, tocEntries, lentPages } = await import('../src/board/lesson-fit.ts');
    const { bookReadParts, bookReadTexts, readLessonText, bookPageAt, zoneBlocks } = await import('../src/chalk/kit/book.ts');
    const root = join(tmp, 'ws');
    await initWorkspace({ slug: 'probe', name: '试读', dir: root, vault: join(tmp, 'vault') });
    const conf = join(root, 'cotutor.json'),
      cfg = json(conf);
    cfg.runtimes = { default: 'stream', stream: { api: 'bailian', model: 'fake-stream' } };
    for (const t of Object.values(cfg.tutors)) delete t.runtime;
    cfg.tutors['chinese-tutor'].book = file;
    cfg.live = { voices: { 'chinese-tutor': 'Serena' } };
    save(conf, cfg);
    const ws = loadWorkspace(root),
      shelf = ws.paths.textbooks,
      cache = join(root, '.cotutor/textbooks');
    assert.ok(shelf.startsWith(tmp + '/'));
    mkdirSync(shelf, { recursive: true });
    copyFileSync(join(catalogDir, pick.file), join(shelf, file));
    ctx = createContext(ws);
    await ctx.reload();
    const upgrade = makeLiveUpgrade({ endpoint: fake.endpoint });
    server = createServer(createHandler(ctx));
    server.on('upgrade', (req, socket, head) => {
      void upgrade(req, socket, head, ctx).then((ok) => {
        if (!ok) socket.destroy();
      });
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = 'http://127.0.0.1:' + server.address().port;
    const bytes = readFileSync(join(catalogDir, pack.file));
    assert.equal(hash(bytes), pack.sha256);
    const res = await fetch(base + '/api/parent/books/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: bytes,
    });
    assert.equal(res.status, 200, await res.text());
    const index = await bookIndex(shelf, cache, file, 'installed'),
      zones = await bookZones(shelf, cache, index, undefined, true);
    assert.equal(Object.keys(zones.vault).length, pick.pages);
    const book = { file, index, zones };
    const entries = tocEntries(book).entries;
    const entry = vertical
      ? entries.find((x) => x.page.pages.includes(index.pages.find((p) => p.printed === verticalItems[slug][0]).n))
      : entries.find((x) => x.title === title);
    assert.ok(entry, '目录找不到 ' + title);
    const data = pageText(entry.page, { book });
    if (writing) {
      data.pages = lentPages(
        book,
        data.pages,
        data.zones,
        index.lessons.find((l) => l.title === title),
      );
      data.blocks = zoneBlocks(data.pages, data.zones, entry.page.layout);
    }
    const allParts = bookReadParts(data.pages, data.sheets, data.blocks);
    const allTexts = bookReadTexts(data.pages, data.blocks);
    const cutoff = allTexts.findIndex((t) => t.label);
    const count = writing || vertical || cutoff < 0 ? allTexts.length : cutoff;
    assert.ok(count >= 2, '题名和正文未能连读');
    const parts = allParts.slice(0, count);
    const texts = allTexts.slice(0, count);
    const spoken = readLessonText(texts);
    const expected = parts.flatMap((p, k) => p.sents.map((text, s) => ({ key: k + '.' + s, k, s, text, boxes: p.says[s] })));
    assert.ok(expected.length > 2 && expected.every((p) => p.boxes.length));
    tts.sentences?.set(
      spoken,
      expected.map((p) => p.text),
    );
    const cloudApi = cloud && await import('./_tongbian-cloud.mjs');
    const prepare = async (text, unit) => {
      const {cardVoice} = await import('../src/schema/config.ts');
      const voice = cardVoice(ws.config.tutors, 'chinese-tutor');
      const r = await cloudApi.prepareCloud({root: cloudRoot, home, slug, cache:ws.dirs.tts, voice, text, unit, cacheOnly});
      tts.requests.push(r);
      return r;
    };
    const primary = cloud && await prepare(spoken, '正文');
    log('已安装分块，目录起页', entry.page.pages[0], expected.length, '个朗读片段');
    const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
    browser = await chromium.launch({
      executablePath: process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      args: [
        ...QUIET_ARGS,
        '--mute-audio',
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
      ],
    });
    page = await browser.newPage({
      viewport: { width: 1133, height: 744 },
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e) => {
      errors.push(e.message);
      log(e.message);
    });
    page.on('websocket', (sock) =>
      sock.on('framesent', ({ payload }) => {
        if (typeof payload !== 'string' || payload[0] !== '{') return;
        const msg = JSON.parse(payload);
        if (msg.t === 'board' && ['open', 'read', 'hear'].includes(msg.body?.k)) events.push(msg.body);
      }),
    );
    page.on('response', async (r) => {
      if (!r.url().includes('/api/kid/textbook/read?')) return;
      const audio = new URL(r.url()).searchParams.has('audio');
      responses.push({ status: r.status(), audio });
      if (!audio && r.ok()) metadata.push(await r.json().catch(() => null));
    });
    await page.addInitScript(installObserver);
    await page.goto(base);
    await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
    const tile = page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').first();
    await tile.tap();
    const stage = page.frameLocator('#st-frame');
    const ready = async () => stage.locator('.bk-board[data-phase="ready"]').waitFor({ timeout: 25000 });
    await ready();
    const tap = async (box, hold = false) => {
      for (let attempt = 0; attempt < 6; attempt++) {
        await page.waitForTimeout(attempt ? 340 : 450);
        const point = await page.evaluate(([l, t, r, b]) => {
          const f = document.querySelector('#st-frame'),
            d = f.contentDocument;
          const v = d.querySelector('.bk-view').getBoundingClientRect(),
            p = d.querySelector('.bk-paper');
          const m = new DOMMatrix(getComputedStyle(p).transform),
            fr = f.getBoundingClientRect();
          const left = fr.x + v.left,
            top = fr.y + v.top;
          const x = left + m.e + ((l + r) * m.a) / 2,
            y = top + m.f + ((t + b) * m.d) / 2;
          return {
            x,
            y,
            cx: left + v.width / 2,
            cy: top + v.height / 2,
            inside: y > top + 42 && y < top + v.height - 36 && x > left + 10 && x < left + v.width - 10,
          };
        }, box);
        if (point.inside) {
          if (hold) {
            await page.mouse.move(point.x, point.y);
            await page.mouse.down();
            await page.waitForTimeout(900);
            await page.mouse.up();
          } else await page.touchscreen.tap(point.x, point.y);
          return;
        }
        await page.mouse.move(point.cx, point.cy);
        await page.mouse.wheel(0, point.y - point.cy);
      }
      throw Error('滚动后仍不可见 ' + JSON.stringify(box));
    };
    await tap(entry.box);
    await page.waitForFunction((t) => document.querySelector('#st-ttl')?.textContent === t, entry.title, { timeout: 30000 });
    await ready();
    await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
    await page.evaluate(() => window.observeBook());
    log('首页、目录、课文已打开');
    if (spots) {
      const checks = [];
      for (const key of spotKeys[slug]) {
        const ix = expected.findIndex(s=>s.key===key);
        assert.ok(ix>=0 && ix+1<expected.length);
        const target = expected[ix];
        await page.evaluate(() => { window.readLog = { media: [], frames: [] }; });
        await tap(target.boxes[0]);
        await page.waitForFunction(() => window.readLog.frames.some(f=>f.soft), null, {timeout:18000});
        const live = await page.evaluate(()=>window.readLog);
        await shot(key);
        const play = live.media.find(m=>m.type==='playing'), pause=live.media.find(m=>m.type==='pause');
        if (!checks.length) await cloudApi.verifyClip(page,primary,expected,metadata[0],ws.dirs.tts);
        assert.ok(live.frames.at(-1)?.soft && live.frames.every(f=>f.key===key), key+' 点读跳到了其他句');
        assert.ok(play && pause && pause.pos>play.pos && Math.abs(play.pos-primary.starts[ix])<=180 &&
          Math.abs(pause.pos-primary.starts[ix+1])<=180, key+' 点读位置偏移');
        checks.push({key, text:target.text, start:play.pos, stop:pause.pos, live});
        log('单句复验', key, play.pos,pause.pos);
        await page.waitForTimeout(350);
      }
      assert.deepEqual(errors, []);
      save(join(dir,'结果.json'),{slug,pack:pack.sha256,audio:primary.audio,checks});
      for (const name of ['异常.png','异常.json']) rmSync(join(dir,name),{force:true});
    } else if (writing) {
      const checks = [];
      for (const [k, s, char] of writingItems[slug]) {
        const part = parts[k];
        assert.equal(part.sents[s], char);
        await page.evaluate(() => {
          window.readLog = { media: [], frames: [] };
        });
        await tap(part.says[s][0]);
        await page.waitForFunction(() => window.readLog.media.some((m) => m.type === 'ended'));
        await page.waitForTimeout(180);
        const item = await page.evaluate(() => window.readLog);
        assert.ok(item.media.some((m) => m.type === 'playing') && item.frames.length > 0);
        assert.ok(item.frames.every((f) => f.key === k + '.' + s && f.boxes.length > 0));
        assert.ok(item.frames[0].boxes.every((b, i) => b.every((v, j) => Math.abs(v - part.says[s][i][j]) < 1)));
        const speech = tts.requests.at(-1);
        assert.ok(speech.text === char && speech.peak > 0);
        if (!checks.length) await shot('点读-' + char);
        checks.push({ char, k, s, item, peak: speech.peak });
      }
      assert.deepEqual(errors, []);
      save(join(dir, '结果.json'), { slug, pack: pack.sha256, checks });
      for (const name of ['异常.png', '异常.json']) rmSync(join(dir, name), { force: true });
      log('通过写字表点读', checks.map((x) => x.char).join(''));
    } else if (vertical) {
      const [printed, x, y, want] = verticalItems[slug];
      const paper = data.pages.find((p) => p.printed === printed),
        sheet = data.sheets.find((p) => p.n === paper.n);
      const top = sheet.top + (paper.h * sheet.s * y) / 1000;
      await tap([x, top, x, top], true);
      await page.locator('#st-pick').waitFor();
      await page.waitForFunction(() => window.readLog.media.some(m => m.type === 'ended'), null, { timeout: 30000 });
      await shot('查字-' + want);
      const word = tts.requests.at(-1);
      assert.equal(word?.text, want);
      assert.ok(word.peak > 0);
      assert.deepEqual(errors, []);
      save(join(dir, '结果.json'), { slug, pack: pack.sha256, printed, x, y, char: word.text, peak: word.peak });
      for (const name of ['异常.png', '异常.json']) rmSync(join(dir, name), { force: true });
      log('长按命中', word.text);
    } else {
      const first = expected.find((x) => x.k > 0 && parts[x.k].no !== 0 && x.text.length >= 4);
      await tap(first.boxes[0]);
      await page.waitForFunction(() => window.readLog.media.some((m) => m.type === 'playing'), null, { timeout: 45000 });
      await shot('1-点读');
      await page.waitForFunction(() => window.readLog.frames.some((m) => m.soft), null, { timeout: 30000 });
      const single = await page.evaluate(() => window.readLog);
      log(
        '点读',
        first.key,
        single.frames.map((x) => x.key),
        single.media.map((x) => x.type),
      );
      const frame = single.frames.at(-1);
      assert.ok(frame.soft && frame.key === first.key && single.frames.every((x) => x.key === first.key));
      assert.ok(await page.locator('#st-reader').isHidden());
      if (cloud) {
        await cloudApi.verifyClip(page,primary,expected,metadata[0],ws.dirs.tts);
        log('云端声音与字时间通过',primary.ms,primary.sources.length,'段');
      }
      await tap(expected[0].boxes[0]);
      await page.locator('#st-reader[data-content="title"]').waitFor();
      await page.waitForTimeout(460);
      await page.evaluate(() => {
        window.readLog = { media: [], frames: [] };
      });
      await page.locator('#reader-play').tap();
      await page.waitForFunction(() => window.readLog.media.some((m) => m.type === 'playing'));
      await page.waitForFunction(() => window.readLog.frames.some((m) => !m.soft && m.k > 0));
      await page.waitForTimeout(260);
      await shot('2-整课朗读');
      log('整课播放中', metadata[0]?.end, '毫秒');
      await page.locator('#reader-again').waitFor({ timeout: Math.max(35000, (metadata[0]?.end ?? 120000) + 16000) });
      await shot('3-读完');
      await page.waitForTimeout(350);
      const full = await page.evaluate(() => window.readLog);
      const speech = tts.requests.find((q) => q.sse);
      save(join(dir, '回放记录.json'), {
        title,
        slug,
        pack: pack.sha256,
        expected,
        metadata,
        single,
        full,
        events,
        responses,
        errors,
        speech,
      });
      assert.deepEqual(errors, []);
      assert.equal(speech?.text, spoken);
      if (!silent) {
        assert.ok(speech.peak > 0);
        assert.deepEqual(metadata[0].times.flat(), speech.starts);
      }
      assert.ok(full.media.some((x) => x.type === 'ended'));
      assert.ok(
        events.some((x) => x.k === 'read' && x.done && x.from === 0 && x.to === parts.at(-1).no),
        '缺少全篇读完回执 ' + JSON.stringify(events),
      );
      assert.ok(responses.some((r) => r.audio && [200, 206].includes(r.status)) && responses.every((r) => r.status < 400));
      const timing = metadata[0];
      const ix = expected.indexOf(first),
        play = single.media.find((m) => m.type === 'playing'),
        stop = single.media.find((m) => m.type === 'pause');
      assert.ok(
        play &&
          stop &&
          stop.pos > play.pos &&
          Math.abs(play.pos - timing.times.flat()[ix]) <= 180 &&
          Math.abs(stop.pos - timing.times.flat()[ix + 1]) <= 180,
        '单句起止不符',
      );
      const trace = validateTrace(expected, full, timing, data, bookPageAt);
      if (cloud) {
        const crossings = expected.flatMap(e => {
          const pages = [...new Set(e.boxes.map(b => bookPageAt(data.sheets, (b[1] + b[3]) / 2)))];
          return pages.length > 1 ? pages.map(n => e.key + '.' + n) : [];
        });
        assert.deepEqual(trace.filter(t=>!t.key.endsWith('.')).map(t=>t.key),crossings,'跨页两侧须分别出现高亮');
        assert.ok(Math.abs(full.media.find(m=>m.type==='ended').pos-primary.ms)<=120);
      }
      // 选文保留单独播放能力，正文播完不串入选文，点选文不重读正文。
      let supplement;
      if (cutoff > 0) {
        const extra = allParts[cutoff],
          q = readLessonText([allTexts[cutoff]]);
        const appendix = cloud && await prepare(q,'附文');
        tts.sentences?.set(q, extra.sents);
        await page.locator('#cv-hold').tap();
        await page.locator('#st-reader').waitFor({ state: 'hidden' });
        await page.evaluate(() => {
          window.readLog = { media: [], frames: [] };
        });
        await tap(extra.says[0][0]);
        await page.waitForFunction(() => window.readLog.media.some((m) => m.type === 'playing'), null, { timeout: 45000 });
        await shot('4-附文');
        await page.waitForFunction(() => window.readLog.media.some((m) => m.type === 'ended'), null, { timeout: 80000 });
        await page.waitForTimeout(250);
        const item = await page.evaluate(() => window.readLog);
        if (cloud) await cloudApi.verifyClip(page,appendix,extra.sents.map(text=>({text})),metadata.at(-1),ws.dirs.tts);
        assert.equal(tts.requests.filter((r) => r.sse).at(-1).text, q);
        assert.deepEqual(
          item.frames
            .filter((f) => !f.soft)
            .map((f) => f.key)
            .filter((k, i, a) => k !== a[i - 1]),
          extra.sents.map((_, s) => cutoff + '.' + s),
        );
        assert.deepEqual(errors, []);
        supplement = { label: extra.info.label, sentences: extra.sents.length };
        save(join(dir, '附文.json'), { ...supplement, item, spans: metadata.at(-1), responses, speech:appendix || undefined });
      }
      const summary = {
        slug,
        title,
        supplement,
        cloud: cloud ? { audio: primary.audio, model:primary.model, voice:primary.voice, sources:primary.sources, repaired:primary.repaired } : undefined,
        verifiedAt: new Date().toISOString(),
        browser: browser.version(),
        pack: pack.sha256,
        source: pick.sha256,
        fullMs: full.media.find((x) => x.type === 'ended').pos,
        tapped: first.key,
        ...(cacheOnly ? { cacheOnly, tapWaitMs: play.tapWaitMs } : {}),
        sentences: expected.length,
        turns: timing.turns?.length ?? 0,
        peak: speech.peak,
        trace,
      };
      save(join(dir, '结果.json'), summary);
      for (const name of ['异常.png', '异常.json']) rmSync(join(dir, name), { force: true });
      log('完成', expected.length, '个片段', summary.fullMs, '毫秒');
    }
  } catch (err) {
    if (page) {
      await shot('异常').catch(() => {});
      const state = await page
        .evaluate(() => ({
          title: document.querySelector('#st-ttl')?.textContent,
          reader: document.querySelector('#cv-hold')?.dataset.reader,
          menu: document.querySelector('#st-reader')?.dataset.content,
          log: window.readLog,
        }))
        .catch(() => null);
      save(join(dir, '异常.json'), { errors, events, responses, metadata, state, speech: tts?.requests, error: String(err) });
      log('页面状态', state?.title, state?.reader, state?.menu, responses, errors);
    }
    console.error(err);
    process.exitCode = cacheOnly && err.code === 'CACHE_MISS' ? 2 : 1;
  } finally {
    await page?.close().catch(() => {});
    await browser?.close();
    fake?.close();
    server?.closeAllConnections();
    server?.close();
    await Promise.all([teacher?.close(), tts?.close()]);
    rmSync(tmp, { recursive: true, force: true });
  }
  process.exit(process.exitCode ?? 0);
}

// 只旁听播放器事件和舞台绘制。时间来自正在解码的媒体，测试不调用播放、定位或高亮逻辑。
function installObserver() {
  if (window !== window.top) return;
  localStorage.setItem('kid-mic-ok', '1');
  window.readLog = { media: [], frames: [] };
  let player, tapAt;
  window.Audio = class extends Audio {
    constructor(...args) {
      super(...args);
      for (const type of ['playing', 'pause', 'ended', 'error', 'seeked'])
        this.addEventListener(type, () => {
          if (!this.src.includes('/api/kid/textbook/read?') && !this.src.includes('/api/kid/reading/')) return;
          player = this;
          window.readLog.media.push({
            type,
            ...(type === 'playing' && tapAt !== undefined ? { tapWaitMs: Math.round(performance.now() - tapAt) } : {}),
            pos: Math.round(this.currentTime * 1000),
            duration: Math.round(this.duration * 1000),
          });
        });
    }
  };
  window.observeBook = () => {
    const frame = document.querySelector('#st-frame'),
      d = frame.contentDocument;
    // 同一时钟记录指尖离开正文到实际起播的时间，不含 Playwright 的等待与截图。
    d.addEventListener('pointerup', () => { tapAt = performance.now(); }, true);
    const observer = new MutationObserver(() => {
      const g = d.querySelector('.bk-say g:not(.bk-gone)');
      if (!g) return;
      const [k, s, n] = g.dataset.say.split('.');
      const key = k + '.' + s,
        soft = g.classList.contains('bk-soft');
      const prev = window.readLog.frames.at(-1);
      if (prev && prev.say === g.dataset.say && prev.soft === soft) return;
      const rects = [...g.querySelectorAll('rect')];
      const boxes = rects.map((r) => {
        const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(r.getAttribute(k)));
        return [x + 3, y + 3, x + w - 3, y + h - 3];
      });
      window.readLog.frames.push({
        say: g.dataset.say,
        key,
        k: Number(k),
        s: Number(s),
        n: Number(n),
        soft,
        boxes,
        pos: player && !player.paused ? Math.round(player.currentTime * 1000) : null,
      });
    });
    observer.observe(d.querySelector('.bk-paper'), {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class'],
    });
  };
}

function validateTrace(expected, full, timing, data, bookPageAt) {
  const frames = full.frames.filter((x) => !x.soft);
  const keys = frames.map((x) => x.key).filter((x, i, a) => !i || x !== a[i - 1]);
  assert.deepEqual(
    keys,
    expected.map((x) => x.key),
    '高亮顺序或片段数不符',
  );
  return frames.map((f, i) => {
    const e = expected.find((x) => x.key === f.key);
    // 舞台按 PDF.js 视口排版，分块索引页宽高已取整。允许千分之一页宽的坐标舍入差。
    const boxes = e.boxes.filter((b) => !f.n || bookPageAt(data.sheets, (b[1] + b[3]) / 2) === f.n);
    assert.ok(
      f.boxes.length > 0 &&
        f.boxes.length === boxes.length &&
        f.boxes.every((b, i) => b.every((v, j) => Math.abs(v - boxes[i][j]) <= 1)),
      f.say + ' 框位不同',
    );
    const ms = timing.turns?.find((t) => t.k === f.k && t.s === f.s && t.n === f.n)?.at ?? timing.times[f.k][f.s];
    const error = f.pos === null ? null : f.pos - ms;
    if (i) assert.ok(error !== null && Math.abs(error) < 330, f.say + ' 延迟 ' + error + ' ms');
    return { key: f.say, pos: f.pos, ms, error };
  });
}
