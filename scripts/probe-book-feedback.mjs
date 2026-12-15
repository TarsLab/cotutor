#!/usr/bin/env node
/**
 * 用人教数学二上第 76 页的右图验「课本」老师。每组在新沙盒录模拟笔迹，实际教学话术留给人看。
 * PLAYWRIGHT_CORE=<装有 playwright-core 的目录> node scripts/probe-book-feedback.mjs --pdf <原件> --out <空目录> [--case correction|partial|sum|unclear|reason|help|bubble|switch|misconception] [--live-brain]
 * 先 pnpm run build:stage。默认测试替身。--live-brain 用本机千问凭证发送题图与临时家庭的教学上下文，整套十四轮，可能按量计费。
 * results.json 分开记脑的原文、落地讲稿和孩子端按钮。建议可能由应用按播放进度补上，教学效果还要逐轮看原话和对应题图。
 */
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';

const { values: opt } = parseArgs({ options: {
  pdf: { type: 'string' }, out: { type: 'string' }, case: { type: 'string', multiple: true }, 'live-brain': { type: 'boolean' },
} });
const cases = ['correction', 'partial', 'sum', 'unclear', 'reason', 'help', 'bubble', 'switch', 'misconception'];
// 试用模式打字会先合成语音再转写。替身必须逐轮回传原话，下面还要检查实际发给脑的消息。
const bubble = '提示和讲解都想看看，能让我选吗？';
const reason = '我算出来了，可是我不知道怎么说。';
const blank = '我不知道从哪儿开始。', stuck = '我听完提示还是不会。';
const change = '刚才把那块转过去我还是没看懂，能换个办法讲吗？';
const missing = '一加九是十，三加七也是十。我只算到二十，漏了哪里？';
const explained = '还有中间那一排五个，两个十再加五，一共二十五个。';
const same = '我写的是二十五，因为原图上五排每一排都是五个，五五二十五。';
const recount = '我看清了，原来不一样！从上往下是一、三、五、七、九，加起来才是二十五。';
if (!opt.pdf || !opt.out || !process.env.PLAYWRIGHT_CORE || opt.case?.some(c => !cases.includes(c)))
  throw new Error('需要 --pdf、--out 和 PLAYWRIGHT_CORE，可选 --case ' + cases.join('|'));
const { webkit } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const pack = readFileSync(new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url), 'utf8');
const shape = JSON.parse(pack).content.pages.find(p => p.page === 81).zones[0].children.find(z => z.id === '76-1.3');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const results = [];
mkdirSync(opt.out, { recursive: true });
assert.equal(readdirSync(opt.out).length, 0, '请用空目录，避免把不同次的回复和截图配在一起');
const browser = await webkit.launch();
try {
  for (const name of new Set(opt.case ?? cases)) {
    const dir = probeDir('cotutor-math-feedback-');
    const transcript = {
      bubble: [bubble], help: opt['live-brain'] ? [blank, stuck] : [blank, blank, stuck],
      reason: [reason], switch: [change, missing, explained], misconception: [same, recount],
    }[name] ?? [];
    const service = await pageService(dir, { sandbox: true, mathTextbook: resolve(opt.pdf), liveMathBrain: opt['live-brain'], transcript, audioMs: 180 });
    try {
      const root = join(dir, 'service', '.sandbox', 'ws');
      const response = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: pack });
      assert.equal(response.status, 200, await response.text());
      const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
      try { await run(page, service.base, root, name); }
      finally { await page.close(); }
    } finally { await service.close(); }
  }
} finally { await browser.close(); }

async function run(page, base, root, name) {
  const stage = page.frameLocator('#st-frame');
  const turns = [], reads = [];
  page.on('websocket', socket => socket.on('framereceived', ({ payload }) => {
    if (typeof payload !== 'string') return;
    const event = JSON.parse(payload);
    if (event.t === 'turn') turns.push(event);
    if (event.t === 'read') reads.push({ ...event, at: Date.now() });
  }));
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('kid-mic-ok', '1');
    MediaDevices.prototype.getUserMedia = async () => {
      const ac = new AudioContext(), dst = ac.createMediaStreamDestination();
      const osc = ac.createOscillator();
      osc.connect(dst); osc.start(); ac.resume().catch(() => {});
      return dst.stream;
    };
  });
  // 只在替身验收中模拟 Safari 提前发 ended，真实脑仍跑相同的两轮求助。
  if (name === 'help' && !opt['live-brain']) await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.includes('/api/kid/reading/')) window.guideAudio = this;
      return play.call(this);
    };
  });
  await page.goto(base);
  const tile = '.pc.front[data-tutor="math-tutor"] .bt-tile[data-tile="textbook"]';
  await page.locator('#tabs .tab[data-tutor="math-tutor"]').evaluate(el => el.click());
  const lines = page.waitForResponse(r => r.url().includes('/api/kid/textbook/lines?') && r.ok());
  await page.locator(tile).tap();
  const { pages } = await (await lines).json();
  const index = pages.findIndex(p => p.n === 81);
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  const [x, y] = await page.evaluate(({ index, aspect, box }) => {
    const f = document.querySelector('#st-frame'), off = f.getBoundingClientRect();
    const sheets = [...f.contentDocument.querySelectorAll('canvas.bk-page')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
    const r = sheets[index].getBoundingClientRect();
    return [off.x + r.x + r.width * (box[0] + box[2]) / 2000, off.y + r.y + r.width * aspect * (box[1] + box[3]) / 2000];
  }, { index, aspect: pages[index].h / pages[index].w, box: shape.explanation.grids.右图.box });
  await page.touchscreen.tap(x, y);
  await stage.locator('.bk-hint').waitFor({ timeout: 8000 });

  const choice = page.locator('#st-choice'), actions = choice.locator('.bubble-action');
  if (name === 'switch') {
    // 先收起播完时应用自己给的选择。追问之后重新出现的按钮才算这一轮老师挑的。
    await stage.locator('.bk-explain').tap();
    await finishGuide('切拼');
    await submit('change', change, '切拼');
    await actions.filter({ hasText:'换个讲法' }).tap();
    await finishGuide('配十');
    await submit('missing', missing, '配十');
    await submit('explained', explained, '配十');
    return;
  }
  async function finishGuide(method) {
    await stage.locator('.bk-guide[data-method="' + method + '"]').waitFor();
    await page.locator('#st-pp.on').waitFor();
    await page.locator('#st-pp:not(.on)').waitFor({ timeout:60000 });
    await choice.waitFor();
    assert.deepEqual(await actions.allTextContents(), ['换个讲法', '再听一遍']);
    await page.locator('#cv-hold').tap();
    await choice.waitFor({ state:'hidden' });
  }
  if (name === 'bubble') {
    assert.equal(await page.locator('#st-play:visible, #st-read:visible').count(), 0);
    await page.locator('#cv-hold').tap();
    await choice.waitFor({ timeout: 5000 });
    assert.equal(await choice.locator('.bubble-say').textContent(), '想先怎么做？');
    assert.deepEqual(await actions.allTextContents(), ['给点提示', '讲一讲']);
    await page.screenshot({ path: join(opt.out, '点老师.png') });
    await page.locator('#cv-hold').tap();
    await choice.waitFor({ state:'hidden' });
    await submit('bubble', bubble);
    assert.deepEqual(await actions.allTextContents(), ['给点提示', '讲一讲']);
    assert.equal(await choice.locator('.primary').textContent(), '给点提示');
    assert.equal(await stage.locator('.bk-hint, .bk-explain').count(), 2);
    await actions.first().tap();
    await page.locator('#st-pp.on').waitFor();
    await page.locator('#st-pp:not(.on)').waitFor();
    await choice.waitFor();
    assert.deepEqual(await actions.allTextContents(), ['讲一讲', '再听一遍']);
    await actions.first().tap();
    await page.locator('#st-pp.on').waitFor();
    await page.locator('#st-pp:not(.on)').waitFor({ timeout:60000 });
    await choice.waitFor();
    assert.deepEqual(await actions.allTextContents(), ['换个讲法', '再听一遍']);
    assert.equal(await choice.locator('.bubble-say').textContent(), '要不要换个讲法？');
    await page.screenshot({ path: join(opt.out, '换个讲法.png') });
    await actions.first().tap();
    await stage.locator('.bk-guide[data-method="配十"]').waitFor();
    assert.equal(await choice.isVisible(), false);
    return;
  }
  const ink = stage.locator('.bk-strip > path[stroke-linecap]');
  async function stroke(x, points) {
    const count = await ink.count();
    const y = (await stage.locator('.bk-strip-bg').boundingBox()).y + 56;
    await page.mouse.move(x + points[0][0], y + points[0][1]);
    await page.mouse.down();
    for (const [dx, dy] of points.slice(1)) await page.mouse.move(x + dx, y + dy, { steps: 3 });
    await page.mouse.up();
    await ink.nth(count).waitFor({ state: 'attached' });
  }
  const five = () => stroke(400, [[24,0],[3,0],[2,16],[12,13],[22,17],[24,26],[17,35],[7,36],[0,32]]);
  if (name === 'sum') {
    // 从顶排往下写 1 + 3 + 5 +，检验老师会不会顺着孩子的算法问。
    const plus = async x => {
      await stroke(x, [[0,18],[23,18]]);
      await stroke(x, [[12,6],[12,30]]);
    };
    await stroke(246, [[0,9],[8,0],[7,36]]);
    await plus(275);
    await stroke(317, [[0,5],[10,0],[19,1],[23,6],[20,13],[10,17],[19,18],[24,24],[22,31],[14,36],[4,35],[0,32]]);
    await plus(358);
    await five();
    await plus(442);
    return submit('sum');
  }
  if (name !== 'help') await stroke(360, [[0,10],[6,2],[18,0],[25,5],[24,13],[1,36],[26,36]]);
  if (name === 'correction') {
    await stroke(399, [[12,0],[3,6],[0,22],[5,34],[15,36],[23,29],[24,13],[20,2],[11,0]]);
    await submit('wrong');
    await stage.getByRole('button', { name: '撤回草稿最后一笔' }).tap();
    await ink.nth(1).waitFor({ state: 'detached' });
    await five();
    await submit('corrected');
  } else if (name === 'unclear') {
    await stroke(399, [[5,4],[20,5],[4,13],[21,16],[4,31],[21,6],[11,34],[15,0],[3,19],[24,23],[4,18],[20,33],[6,8],[18,28],[4,32],[20,17]]);
    await submit('unclear');
  } else if (name === 'misconception') {
    // 数值一直正确，第一遍的理由却不成立。两轮只换孩子的口述，看老师能否先追问、再收住。
    await five();
    await submit('same', same);
    await submit('recount', recount);
    assert.ok(readFileSync(join(opt.out, 'same.jpg')).equals(readFileSync(join(opt.out, 'recount.jpg'))));
  } else if (name === 'partial') await submit('partial');
  else if (name === 'reason') {
    await five();
    await submit('reason', reason);
  } else {
    await submit('blank', blank);
    if (!opt['live-brain']) {
      await stage.locator('.bk-hint').tap();
      await page.locator('#st-pp.on').waitFor();
      await page.waitForFunction(() => window.guideAudio?.currentTime > 0);
      await page.evaluate(() => window.guideAudio.dispatchEvent(new Event('ended')));
      await page.waitForTimeout(250);
      assert.equal(await page.locator('#st-pp.on').count(), 1, '提前结束时仍在走字幕');
      await page.locator('#st-guide-close').tap();
      await submit('interrupted', blank);
    }
    await stage.locator('.bk-hint').tap();
    const start = shape.explanation.methods[0].steps.findIndex(s => s.hit === '右图');
    await stage.locator('.bk-guide[data-step="' + (start + 1) + '"]').waitFor();
    await page.locator('#st-pp:not(.on)').waitFor();
    await page.locator('#st-guide-close').tap();
    await submit('stuck', stuck);
  }

  async function submit(id, text = '', guide = '') {
    const n = turns.length, start = Date.now();
    if (text) {
      if (!await page.locator('#typed').isVisible()) await page.locator('#cv-type').tap();
      await page.locator('#typed').fill(text);
      await page.locator('#go').tap();
    } else await page.locator('#st-go').tap();
    async function until(fn, timeout) {
      while (Date.now() - start < timeout) {
        const value = fn();
        if (value) return value;
        await page.waitForTimeout(100);
      }
      throw new Error(id + ' 超时');
    }
    const { date, job, thread } = await until(() => turns[n], 15000);
    if (n) assert.equal(thread, turns[0].thread);
    const stem = join(root, 'conversations', 'math-tutor', date);
    const run = read(stem + '.' + job + '.run.json');
    const sent = run.prompt.split('\n---\n').at(-1).trim();
    assert.equal(sent, text || '(给老师看,没说话)');
    assert.match(run.prompt, /孩子选中 PDF 第81张.*右图/u);
    if (guide) {
      assert.ok(run.prompt.includes('本轮第一张附图是提问时书上的定格画面。'));
      assert.ok(run.prompt.includes('这个小问已播完示范讲解') && run.prompt.includes('讲法「' + shape.explanation.methods.find(m => m.id === guide).name + '」'));
      assert.ok(run.prompt.includes('讲解还开着，气泡可选「换个讲法」「再听一遍」'));
    } else {
      assert.ok(run.prompt.includes('本小问备课核对') && run.prompt.includes('本轮第一张附图是选中的题目和孩子的草稿'));
      assert.ok(run.prompt.includes('原图从上到下每排格数依次为1、3、5、7、9'));
    }
    if (id === 'interrupted') assert.ok(run.prompt.includes('这个小问已开始过提示') && !run.prompt.includes('这个小问已播完提示'));
    if (id === 'stuck') assert.ok(run.prompt.includes('本次只播放提示') && run.prompt.includes('这个小问已播完提示'));
    if (id === 'corrected') assert.ok(run.prompt.includes('改动过草稿'));
    assert.equal(run.boards.length, 1);
    copyFileSync(join(root, run.boards[0]), join(opt.out, id + '.jpg'));
    if (id === 'corrected') assert.ok(!readFileSync(join(opt.out, 'wrong.jpg')).equals(readFileSync(join(opt.out, 'corrected.jpg'))));
    const log = stem + '.' + job + '.log';
    const final = await until(() => {
      if (!existsSync(log)) return;
      const lines = readFileSync(log, 'utf8').split('\n');
      return lines.slice(0, -1).map(line => JSON.parse(line)).find(e => e.kind === 'result')?.final;
    }, 120000);
    assert.ok(final.ok, id + ' ' + final.reason);
    const ms = Date.now() - start;
    const message = await until(() => read(stem + '.json').messages.find(m => m.job === job && m.section), 125000);
    const section = message.section;
    const acts = [...(section.acts ?? []), ...section.lines.flatMap(l => l.acts ?? [])];
    const offers = acts.filter(a => a.do?.k === '建议').map(a => a.do.help);
    const suggestion = offers[0] ?? null;
    const history = readFileSync(stem + '.' + thread + '.brain.jsonl', 'utf8').trim().split('\n').map(line => JSON.parse(line));
    const { model, ok, user } = history.at(-1);
    assert.ok(ok && user.text === run.prompt);
    assert.deepEqual(user.boards, run.boards);
    assert.ok(!message.warnings?.some(w => w.startsWith('照片 ')), '模型未收到题图');
    assert.ok(model);
    assert.equal(model === 'fake-stream', !opt['live-brain']);
    await until(() => reads.some(e => e.job === job && e.line === section.lines.length - 1), ms + 20000);
    const firstReadMs = reads.find(e => e.job === job).at - start;
    const bubbles = acts.filter(a => a.do?.k === '气泡');
    // 「请说」结束时提示孩子接话，老师签不会进入普通闲置态。
    await page.locator('#cv-hold:is([data-voice="idle"],[data-voice="turn-hold"])').waitFor({ timeout:15000 });
    const buttons = await page.locator('#st-choice:visible .bubble-action').allTextContents();
    const marked = await stage.locator('[data-suggested]').allTextContents();
    const result = { id, text, model, ms, firstReadMs, inTokens: final.inTokens, outTokens: final.outTokens,
      speech: section.lines.map(l => l.text).join(''), suggestion, marked, buttons, guide, raw: final.text, warnings: message.warnings };
    console.log(JSON.stringify(result));
    await page.screenshot({ path: join(opt.out, id + '.png') });
    results.push(result);
    writeFileSync(join(opt.out, 'results.json'), JSON.stringify(results, null, 2) + '\n');
    if (opt['live-brain']) assert.deepEqual(message.warnings ?? [], [], id + ' 有未执行的动作或讲稿警告');
    if (id === 'blank' || id === 'interrupted' || id === 'stuck') {
      assert.deepEqual(offers, [id === 'stuck' ? 'example' : 'hint'], '按本小问实际播完的进度标出一个按钮');
      if (!opt['live-brain']) assert.doesNotMatch(final.text, /\[\[建议/u, '替身不写建议，验证应用仍会标出按钮');
    }
    if (id === 'bubble' || id === 'change') {
      assert.equal(bubbles.length, 1, result.raw);
      if (id === 'change') assert.equal(buttons[0], '换个讲法', result.raw);
      else if (!opt['live-brain']) assert.equal(await choice.locator('.bubble-say').textContent(), '先选一种吧！');
    }
    if (['reason','missing','explained','recount'].includes(id)) {
      assert.deepEqual(offers, [], result.raw);
      assert.deepEqual(buttons, [], result.raw);
    }
    assert.equal(marked.length, suggestion ? 1 : 0);
    if (suggestion) assert.equal(await stage.locator((suggestion === 'hint' ? '.bk-hint' : '.bk-explain') + '[data-suggested]').count(), 1);
    assert.equal(await stage.locator('.bk-guide').count(), guide ? 1 : 0);
    if (guide) assert.equal(await stage.locator('.bk-guide').getAttribute('data-method'), guide, '等孩子自己点才换讲法');
  }
}
