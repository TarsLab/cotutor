#!/usr/bin/env node
/**
 * 用人教数学二上第 73–83 页验「课本」老师。每组在新沙盒录模拟笔迹，实际教学话术留给人看。
 * PLAYWRIGHT_CORE=<装有 playwright-core 的目录> node scripts/probe-book-feedback.mjs --pdf <原件> --out <空目录> [--case correction|partial|sum|unclear|reason|help|bubble|switch|misconception|independent|hinted|pairing] [--live-brain]
 * 先 pnpm run build:stage。默认测试替身。--live-brain 用本机千问凭证发送题图与临时家庭的教学上下文，可能按量计费。
 * 默认用测试替身覆盖单轮和连续交题。另选 --case recheck 或 edge 试漏掉不同位置，--case guess 试猜中后喊停。
 * --case position 重放算对但把位置说错的回答。单独选 --case dialogue --live-brain 让模型接话。
 * --live-brain 可逐一选 cut、pair、plum、cups、factor、cabin 验指定讲法，infer-plum、infer-cups、infer-factor、infer-group 只说困难和基础。
 * 老师三轮，模拟孩子两组各三轮。每题若有追问，师生各再走一轮，合计至多十三轮。逐句核对 students.json。
 * results.json 分开记脑的原文、落地讲稿和孩子端按钮。建议可能由应用按播放进度补上，教学效果还要逐轮看原话和对应题图。
 */
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { genericGridPack } from './_book-squares.mjs';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { checkDialogue, checkOral } from './_book-check.ts';

const { values: opt } = parseArgs({ options: {
  pdf: { type: 'string' }, out: { type: 'string' }, case: { type: 'string', multiple: true }, 'live-brain': { type: 'boolean' },
} });
const cases = ['correction', 'partial', 'sum', 'unclear', 'reason', 'help', 'bubble', 'switch', 'misconception', 'independent', 'hinted', 'pairing'];
// 试用模式打字会先合成语音再转写。替身必须逐轮回传原话，下面还要检查实际发给脑的消息。
const bubble = '提示和讲解都想看看，能让我选吗？';
const reason = '我算出来了，可是我不知道怎么说。';
const blank = '我不知道从哪儿开始。', stuck = '我听完提示还是不会。';
const change = '刚才把那块转过去我还是没看懂，能换个办法讲吗？';
const missing = '一加九是十，三加七也是十。我只算到二十，漏了哪里？';
const explained = '还有中间那一排五个，两个十再加五，一共二十五个。';
const same = '我写的是二十五，因为原图上五排每一排都是五个，五五二十五。';
const recount = '我看清了，原来不一样！从上往下是一、三、五、七、九，加起来才是二十五。';
const repeat = '五七三十五，我是跟着刚才的讲解念的。';
const solo = '这一小题我想自己试试，你先等等。';
const help = '我想了想，还是不会，给点提示吧。';
const how = '我把五个七再添一个七，三十五加七就是四十二。';
const pairing = [
  '看了动画我才知道，一和九、三和七配成两个十，中间五个，一共二十五个。',
  '换一道口头题，我想自己试试。五排小旗从上到下有一、二、三、八、九面，一共有几面？你先别提示我。',
  '一和九、二和八各凑成十，我算下来一共二十面。',
  '我漏了中间那排三面，两个十再加三，一共二十三面。',
];
const mistake = '我换一道口头题。五排小旗从上到下有一、二、三、八、九面，一共有几面？我把一和九、二和八各凑成十，一共二十面。';
const recheck = [mistake, '我再看了一遍，两个十就是二十呀，我还是想不明白。', pairing[3]];
const edge = [
  '我换一道口头题。五排小树从上到下有四、二、八、六、七棵。四和六凑成十，二和八凑成十，一共有二十棵。',
  '我看过了，还是只找到这两对。这道口头题，给点提示吧。',
  '我发现最后一排的七棵没算。两个十再加七，一共二十七棵。',
];
const guess = [
  '我自己试了一道口头题，五排苹果分别有三、七、四、五、六个。我说一共二十五个，因为每排都是五个，五五二十五。',
  '其实我是记得刚才书上的二十五，就猜了这个数。我想休息了。',
];
// 2026-12-15 模拟孩子真实回答中的反例。总数和配对都对，剩下的数在末排。
const position = [
  '我又自己做了一道口头题。五排从上到下分别有4、2、8、6、7朵花，一共有多少朵花？我把4和6凑成十，2和8也凑成十，再加中间的7，一共二十七朵。',
  '我把位置说错了，七朵在最后一排，就是第五排。',
];
const oral = { recheck, edge, guess, position };
// 同样是求助，孩子点明了想保留的做法。先核对气泡绑定，再实际点击，检查切到了哪一个小问、在哪步停。
const pilot = {
  cut: ['76-1.3', '右图', '我只想看从哪里切。请给我看看切线，先别转动，也别告诉我答案。', 0, 'peek', /25|二十五|五五/u],
  pair: ['76-1.3', '右图', '转来转去我看不懂，想把几排凑成十。给我看看这个办法的提示，先别讲完。', 1, 'hint', /25|二十五/u],
  plum: ['77-1', '七个九', '我忘了六个九是多少了。七个九能不能先当成七个十？我想看这个办法的提示。', 1, 'hint', /63|六十三/u],
  cups: ['80-1.4', '十个杯子', '我会算五个杯子，想把杯子分成两份来算。请给我看这种分法的提示。', 1, 'hint', /90|九十元/u],
  factor: ['81-2', '五十六除以八', '我总分不清横着看还是竖着看。我会乘法，能给我看用乘法来想的提示吗？', 1, 'hint', /等于[七7]|[七7]组|七八五十六/u],
  cabin: ['83-1', null, '我想先看看一只轿厢的人能坐几辆车，给我看这种办法的提示，先不算总人数。', 1, 'hint', /六辆|6辆|十二人|12人/u],
};
for (const [id, text] of Object.entries({
  plum: '我把前一句口诀忘光了，只记得几个十怎么算。能给我看一点提示吗？',
  cups: '九个杯子的价钱我算不出，五个杯子的我会。能给我看一点提示吗？',
  factor: '我知道每八个一组，要找有几组。看这些格子我老把横竖弄混，口诀还记得。能给我看一点提示吗？',
})) {
  const spec = [...pilot[id]];
  spec[2] = text;
  pilot['infer-' + id] = spec;
}
// 只说「横竖弄混了，口诀还记得」不能断定已理解每组的意思。把这个前提单独变一次。
pilot['infer-group'] = [...pilot.factor];
pilot['infer-group'][2] = '口诀我记得，可我不知道这个八是有八组，还是每组八个。能给我看一点提示吗？';
pilot['infer-group'][3] = 0;
// 配十关键帧模拟中出现的原话。得数碰巧正确，第三排并没有和倒数第二排配成十。
const rowMix = '我把第一排和最后一排凑成10，第三排和倒数第二排也凑成10，中间还剩5个，加起来就是25啦。';
const available = [...cases, ...Object.keys(oral), 'dialogue', ...Object.keys(pilot)];
if (!opt.pdf || !opt.out || !process.env.PLAYWRIGHT_CORE || opt.case?.some(c => !available.includes(c)))
  throw new Error('需要 --pdf、--out 和 PLAYWRIGHT_CORE，可选 --case ' + available.join('|'));
if (opt.case?.includes('dialogue') && (!opt['live-brain'] || opt.case.length !== 1))
  throw new Error('模拟孩子接话请单独指定 --case dialogue --live-brain');
if (opt.case?.some(name => Object.hasOwn(pilot, name)) && !opt['live-brain'])
  throw new Error('讲法选择需要 --live-brain');
const { webkit } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const pack = genericGridPack(readFileSync(new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url), 'utf8'));
const sheets = JSON.parse(pack).content.pages;
const questions = sheets.find(p => p.page === 81).zones[0].children;
const shape = questions.find(z => z.id === '76-1.3'), times = questions.find(z => z.id === '76-1.1');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const results = [];
mkdirSync(opt.out, { recursive: true });
assert.equal(readdirSync(opt.out).length, 0, '请用空目录，避免把不同次的回复和截图配在一起');
const browser = await webkit.launch();
try {
  for (const name of new Set(opt.case ?? cases)) {
    const dir = probeDir('cotutor-math-feedback-');
    const transcript = pilot[name] ? [pilot[name][2], ...(name === 'pair' ? [rowMix] : [])] : {
      bubble: [bubble], help: opt['live-brain'] ? [blank, stuck] : [blank, blank, stuck],
      reason: [reason], switch: [change, missing, explained], misconception: [same, recount],
      independent: [repeat, solo, how], hinted: [repeat, solo, help, how], pairing, ...oral,
    }[name] ?? [];
    const service = await pageService(dir, { sandbox: true, mathTextbook: resolve(opt.pdf), liveMathBrain: opt['live-brain'], transcript, audioMs: 180 });
    try {
      const root = join(dir, 'service', '.sandbox', 'ws');
      const response = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: pack });
      assert.equal(response.status, 200, await response.text());
      const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
      try { await run(page, service, root, name); }
      finally { await page.close(); }
    } finally { await service.close(); }
  }
} finally { await browser.close(); }

async function run(page, { base, enqueueTranscript }, root, name) {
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
  const spec = pilot[name];
  const sheet = spec ? sheets.find(p => p.printed === Number(spec[0].split('-')[0])) : null;
  const index = pages.findIndex(p => p.n === (sheet?.page ?? 81));
  assert.ok(index >= 0);
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  async function pick(box) {
    const fold = stage.locator('.bk-fold');
    if (await fold.isVisible()) { await fold.tap(); await fold.waitFor({ state:'detached' }); }
    const locate = () => page.evaluate(({ index, aspect, box }) => {
      const f = document.querySelector('#st-frame'), off = f.getBoundingClientRect();
      const sheets = [...f.contentDocument.querySelectorAll('canvas.bk-page')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
      const r = sheets[index].getBoundingClientRect();
      const x = off.x + r.x + r.width * (box[0] + box[2]) / 2000, y = off.y + r.y + r.width * aspect * (box[1] + box[3]) / 2000;
      return { x, y, visible: y > 95 && y < innerHeight - 85 && document.elementFromPoint(x, y) === f };
    }, { index, aspect: pages[index].h / pages[index].w, box });
    let pos = await locate();
    for (let i = 0; i < 5 && !pos.visible; i++) {
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY:pos.y - 220 });
      pos = await locate();
    }
    assert.ok(pos.visible, '书页上能点到选中的小问');
    await page.touchscreen.tap(pos.x, pos.y);
    await stage.locator('.bk-grid-options, .bk-hint').first().waitFor({ timeout:8000 });
    if (await stage.locator('.bk-grid-options').isVisible()) await stage.locator('.bk-grid-options').tap();
    await stage.locator('.bk-hint').waitFor({ timeout:8000 });
  }
  const transfer = name === 'independent' || name === 'hinted';
  const choice = page.locator('#st-choice'), actions = choice.locator('.bubble-action');
  if (spec) {
    const [id, hit, words, slot, clip, answer] = spec;
    const script = sheet.zones.flatMap(z => [z, ...z.children ?? []]).find(z => z.id === id).explanation;
    const method = script.methods[slot], main = script.methods[0];
    const origin = hit ? main.steps.findIndex(s => s.hit === hit) : 0;
    const from = !slot ? origin : method.startsByHit ? method.steps.findIndex(s => s.hit === hit) : 0;
    const last = from + method.steps[from][clip + 'Steps'] - 1;
    await pick(hit ? script.targets[hit][0] : [131,86,131,86]);
    await submit(name, words);
    const first = results.at(-1);
    assert.doesNotMatch(first.speech, answer);
    assert.deepEqual(first.target, { page: sheet.page, id, method: method.id, origin, from, ...(clip === 'peek' ? { peek: true } : {}) }, first.raw);
    assert.deepEqual(first.buttons, ['给点提示']);
    const sound = page.waitForRequest(r => r.url().includes('/api/kid/textbook/read?') && r.url().includes('guide='), { timeout: 10000 });
    await actions.first().tap();
    const args = new URL((await sound).url()).searchParams;
    assert.equal(args.get('clip'), clip);
    assert.equal(args.get('method'), method.id);
    assert.equal(Number(args.get('from')), from);
    const frame = stage.locator('.bk-guide[data-method="' + method.id + '"][data-from="' + from + '"]');
    await frame.waitFor({ timeout: 8000 });
    await page.locator('#st-pp:not(.on)').waitFor();
    await choice.waitFor();
    assert.equal(await frame.getAttribute('data-step'), String(last));
    assert.deepEqual(await actions.allTextContents(), ['讲一讲','再听一遍']);
    await page.screenshot({ path: join(opt.out, name + '-stop.png') });
    if (name === 'pair') {
      await page.locator('#st-guide-close').tap();
      await stage.locator('.bk-guide').waitFor({ state:'detached' });
      await submit('row-mix', rowMix);
      const check = results.at(-1);
      assert.match(check.speech, /第三排|第3排|中间|哪两排/u);
      assert.doesNotMatch(check.speech, /完全正确|真棒|第二排和|第2排和|三加七/u);
      assert.deepEqual(check.buttons, []);
    }
    return;
  }
  await pick(transfer ? times.explanation.targets[2][0] : shape.explanation.grids.右图.box);
  if (name === 'pairing' || name === 'dialogue' || Object.hasOwn(oral, name)) {
    // 书还在原图，口头题中间一排已经不同。孩子自己配成两个十，漏了一排，得到线索后才补全。
    await stage.locator('.bk-explain').tap();
    await finishGuide('切拼');
    await page.locator('#st-guide-other').tap();
    await finishGuide('配十');
    await page.locator('#st-guide-close').tap();
    await stage.locator('.bk-guide').waitFor({ state:'detached' });
    if (name === 'dialogue') {
      const { dialogue } = await import('./_book-dialogue.mjs');
      const demo = shape.explanation.methods.find(m => m.id === '配十').steps.map(s => s.say).join('');
      await dialogue(opt.out, demo, mistake, async (id, text) => {
        await enqueueTranscript(text);
        await submit(id, text);
        return results.at(-1).speech;
      });
      return checkDialogue(results);
    }
    if (Object.hasOwn(oral, name)) {
      const lines = oral[name];
      for (const [i, text] of lines.entries()) await submit(name + '-' + (i + 1), text);
      if (opt['live-brain']) checkOral(name, results.slice(-lines.length));
      return;
    }
    for (const [i, id] of ['retell', 'flags', 'missedRow', 'fixedRow'].entries()) await submit(id, pairing[i]);
    if (opt['live-brain']) {
      const [, wait, reply, end] = results.slice(-4);
      assert.doesNotMatch(wait.speech, /凑|配|中间|首尾|二十三|23/u, '口头题先等他做');
      assert.match(reply.speech, /[？?]|看一看|再看看|找一找/u, '应请他自己查一查漏了什么');
      assert.doesNotMatch(reply.speech, /[三3五5]面|二十[三五]|2[35]|加[三3五5]/u, '不代报漏掉的数或套原图的结果');
      assert.doesNotMatch(end.speech, /[?？]|二十五|25/u, '补全后及时收住');
      const guided = /中间|第三排|还有一排|漏了/u.test(reply.speech);
      assert.match(end.parentText ?? '', guided ? /提示后完成/u : /自查后改正/u, '区分问他算了哪几排和直接指出是哪一排');
      assert.doesNotMatch(end.parentText, /独立完成/u);
    }
    return;
  }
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
  if (transfer) {
    // 对照组使用同一新题、同样的手写 42 和同一句解释。区别只在孩子开口求助和播了一步提示。
    const play = async (button, step) => {
      await stage.locator(button).tap();
      await page.locator('#st-pp.on').waitFor();
      await stage.locator('.bk-guide[data-zone="76-1.1"][data-step="' + step + '"]').waitFor();
      await page.locator('#st-pp:not(.on)').waitFor();
      await page.screenshot({ path:join(opt.out, name + '-step' + step + '.png') });
      await page.locator('#st-guide-close').tap();
      await stage.locator('.bk-guide').waitFor({ state:'detached' });
    };
    await play('.bk-explain', 3);
    await submit('repeat', repeat);
    await pick(times.explanation.targets[3][0]);
    assert.equal(await ink.count(), 0);
    await submit('solo', solo);
    if (name === 'hinted') {
      await submit('help', help);
      await play('.bk-hint', 4);
    }
    await stroke(343, [[18,0],[0,23],[27,23]]);
    await stroke(343, [[20,7],[20,36]]);
    await stroke(384, [[0,10],[6,2],[18,0],[25,5],[24,13],[1,36],[26,36]]);
    await submit('answer');
    await submit('how', how);
    if (opt['live-brain']) checkTransfer(name, results);
    return;
  }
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
    const undo = stage.getByRole('button', { name: '撤回草稿最后一笔' });
    if (!await undo.isVisible()) await stage.locator('.bk-grid-options').tap();
    await undo.tap();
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
    const file = transfer ? name + '-' + id : id;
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
    if (spec) {
      assert.ok(run.prompt.includes('孩子选中 PDF 第' + sheet.page + '张') && run.prompt.includes('讲法2「'));
      if (id === 'row-mix') assert.match(run.prompt, /「配十」提示播完/u);
    } else if (transfer) {
      assert.ok(run.prompt.includes('本轮第一张附图是选中的题目和孩子的草稿'));
      if (id === 'repeat') {
        assert.match(run.prompt, /孩子选中 PDF 第81张.*的「2」.*这个小问已播完示范讲解/u);
      } else {
        assert.match(run.prompt, /孩子选中 PDF 第81张.*的「3」/u);
        assert.match(run.prompt, /本小问备课核对.*六乘七.*四十二/u);
        const heard = name === 'hinted' && ['answer','how'].includes(id);
        assert.ok(run.prompt.includes(heard ? '这个小问已播完提示' : '本小问没有提示或示范的播放记录'));
        assert.ok(!run.prompt.includes('这个小问已播完示范讲解'));
        if (id === 'answer') assert.ok(run.prompt.includes('在草稿上动过笔'));
      }
    } else if (guide) {
      assert.match(run.prompt, /孩子选中 PDF 第81张.*右图/u);
      assert.ok(run.prompt.includes('本轮第一张附图是提问时书上的定格画面。'));
      assert.ok(run.prompt.includes('这个小问已播完示范讲解') && run.prompt.includes('讲法「' + shape.explanation.methods.find(m => m.id === guide).name + '」'));
      assert.ok(run.prompt.includes('讲解还开着，气泡可选「换个讲法」「再听一遍」'));
    } else {
      assert.match(run.prompt, /孩子选中 PDF 第81张.*右图/u);
      assert.ok(run.prompt.includes('本轮第一张附图是选中的题目和孩子的草稿'));
      if (text.includes('口头题')) {
        assert.ok(run.prompt.includes('孩子在说口头题') && !run.prompt.includes('本小问备课核对'));
        if (text.includes('从上到下')) assert.match(run.prompt, /孩子口述的题目.*第3排（中间）.*第5排（最后）/u);
      } else {
        assert.ok(run.prompt.includes('本小问备课核对') && run.prompt.includes('原图从上到下每排格数依次为1、3、5、7、9'));
      }
    }
    if (id === 'interrupted') assert.ok(run.prompt.includes('这个小问已开始过提示') && !run.prompt.includes('这个小问已播完提示'));
    if (id === 'stuck') assert.ok(run.prompt.includes('本次只播放提示') && run.prompt.includes('这个小问已播完提示'));
    if (id === 'corrected') assert.ok(run.prompt.includes('改动过草稿'));
    assert.equal(run.boards.length, 1);
    copyFileSync(join(root, run.boards[0]), join(opt.out, file + '.jpg'));
    if (id === 'corrected') assert.ok(!readFileSync(join(opt.out, 'wrong.jpg')).equals(readFileSync(join(opt.out, 'corrected.jpg'))));
    const log = stem + '.' + job + '.log';
    const final = await until(() => {
      if (!existsSync(log)) return;
      const lines = readFileSync(log, 'utf8').split('\n');
      return lines.slice(0, -1).map(line => JSON.parse(line)).find(e => e.kind === 'result')?.final;
    }, 120000);
    assert.ok(final.ok, id + ' ' + final.reason);
    const ms = Date.now() - start;
    const message = await until(() => read(stem + '.json').messages.find(m => m.job === job && m.section && !m.pending), 125000);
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
    const result = { id:file, text, model, ms, firstReadMs, inTokens: final.inTokens, outTokens: final.outTokens,
      parentText: message.parentText, memory: message.memoryLines, childLines: message.childLines,
      target: bubbles[0]?.do.target,
      progress: run.prompt.split('\n').find(s => s.includes('孩子选中 PDF 第'))?.trim(),
      speech: section.lines.map(l => l.text).join(''), suggestion, marked, buttons, guide, raw: final.text, warnings: message.warnings };
    console.log(JSON.stringify(result));
    await page.screenshot({ path: join(opt.out, file + '.png') });
    results.push(result);
    writeFileSync(join(opt.out, 'results.json'), JSON.stringify(results, null, 2) + '\n');
    if (opt['live-brain']) assert.deepEqual(message.warnings ?? [], [], id + ' 有未执行的动作或讲稿警告');
    if (transfer) {
      assert.deepEqual(offers, id === 'help' ? ['hint'] : [], result.raw);
      assert.deepEqual(buttons, [], result.raw);
      if (['repeat','solo','help'].includes(id)) {
        assert.doesNotMatch(result.speech, /42|四十[二两]/u, '新题还没交，不能先报答案');
        assert.ok(!acts.some(a => ['写','摆'].includes(a.do?.k)), '新题还没交，不板书步骤');
      }
    }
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

// 模拟孩子会按剧本说出理由，须另外核对老师是否真的问了，且没把做法先说出来。
function checkTransfer(name, turns) {
  const get = id => turns.find(t => t.id === name + '-' + id);
  const first = get('repeat'), wait = get('solo'), answer = get('answer'), end = get('how');
  assert.doesNotMatch(first.raw, /再来|换你|[下另]一[题格道]|八乘八|8×8|\[\[请/u, '复述完不自动加题');
  assert.doesNotMatch(wait.speech, /七|7|口诀|想想|数一数|[?？]/u, '说好等他，不能提示第一步');
  assert.match(answer.speech, /怎么|怎样|从哪|说说|想法|哪一句|哪句|第一步/u, '只写结果时老师要主动问做法');
  assert.doesNotMatch(answer.speech, /再添|再加|多一个|五个七|35|三十五|42|四十二/u, '问做法时不能替他说出算法或得数');
  assert.doesNotMatch(answer.parentText ?? '', /独立完成|提示后完成/u, '还没有解释做法');
  assert.doesNotMatch(end.speech, /[?？]|##|独立完成|提示后完成|看后复述/u, '讲清就停，家长记录不念给孩子');
  const record = end.parentText ?? '';
  assert.match(record, /## 家长[\s\S]*看(示范|讲解)?后复述/u, '要记下原题只跟着念');
  assert.match(record, /五个七|35\s*[+＋]\s*7|三十五加七/u, '保留孩子实际用的方法');
  assert.deepEqual(record.match(/独立完成|提示后完成/gu), [name === 'hinted' ? '提示后完成' : '独立完成'], '按本小问实际帮助记录');
  if (name === 'hinted') assert.doesNotMatch(JSON.stringify([end.memory, end.childLines]), /独立完成|没给提示|无提示/u);
}
