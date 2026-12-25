/** 数学作业只借本册讲法。用出厂讲稿验题意，用临时 PDF、作业照片和本地替身验整轮取材、出处和孩子端边界。 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jpeg from 'jpeg-js';
import { matchHomework } from '../src/scenes/math-homework.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { bookSheets, bookTeacherLines, zoneBlocks } from '../src/chalk/kit/book.ts';
import { cardVoice, PHOTO_PAGE, zonesKidPage, zonePageProblems, type BookExplanation, type GuideMethod, type PackedZone } from '../src/schema/index.ts';
import { homeworkDemo, homeworkExample } from '../src/runtime/context/homework-methods.ts';
import { FAKE_RUNTIMES, startFakeTeacher } from './_fake-teacher.ts';
import { startFakeTts } from './_fake-tts.ts';
import { writeKeys } from './_keys.ts';
import { makePdf } from './_text-pdf.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(await readFile(file, 'utf8'));
const methods: GuideMethod[] = [];
for (const p of content.pages) {
  function visit(z: PackedZone) {
    for (const m of z.explanation?.methods ?? []) {
      const prep = z.teacher?.prep?.find(t => t.method === m.id);
      assert.ok(prep);
      methods.push({ page: p.page, zone: z.id, kind: z.kind, method: m.id, name: m.name, prep, speech: m.steps.map(s => s.say).join(' ') });
    }
    z.children?.forEach(visit);
  }
  p.zones.forEach(visit);
}
assert.equal(methods.length, 39);
const flowers = content.pages.find(p => p.printed === 75)!.zones.find(z => z.id === '75-1')!.explanation!;
const jump = flowers.methods.find(m => m.id === '跳八')!;
const firstSteps = homeworkDemo(flowers, jump.id, jump.name)!.methods[0].steps;
assert.deepEqual(firstSteps.map(s => s.say), jump.steps.slice(0, 3).map(s => s.say));
assert.equal(firstSteps[2].jump?.label, '+8');
const tiles = content.pages.find(p => p.printed === 73)!.zones.find(z => z.id === '73-4')!.explanation!;
const added = homeworkDemo(tiles, '添七', tiles.methods[0].name)!.methods[0].steps;
assert.equal(added.length, 3);
assert.deepEqual(added[2].light, ['拼图一', '拼图二']);
assert.equal(homeworkDemo({ ...flowers, practiceBottom: 350 }, jump.id, jump.name), null);
const followUp = { ...jump, steps: [{ ...jump.steps[0], hit: '追问' }, ...jump.steps.slice(1)] };
assert.equal(homeworkDemo({ ...flowers, methods: [followUp], practiceRows: { 追问: [400, 600] } }, jump.id, jump.name), null);
const trySteps = (...steps: BookExplanation['methods'][number]['steps']) =>
  homeworkDemo({ methods: [{ id: '摆', name: '摆一摆', steps }] }, '摆', '摆一摆')?.methods[0].steps;
const move = { say: '再摆一组。', groups: { each: 8, from: 1, to: 2 } }, askNext = { say: '一共有几个？' }, answer = { say: '一共有十六个。' };
assert.deepEqual(trySteps({ ...move, hintSteps: 1, partSteps: 3 }, askNext, answer), [move]);
assert.deepEqual(trySteps(move, askNext, answer), [move, askNext]);
assert.equal(trySteps(move, answer), undefined);
assert.equal(trySteps(askNext, answer), undefined);
assert.equal(trySteps(move, askNext), undefined);
assert.equal(trySteps(move, { say: askNext.say + answer.say }, answer), undefined);
assert.equal(trySteps({ ...move, write: [{ at: '格', text: '16' }] }, askNext, answer), undefined);
assert.equal(trySteps({ ...move, paper: '16' }, askNext, answer), undefined);
assert.equal(trySteps({ ...move, partSteps: 2 }, askNext, answer), undefined);
check('跳八只演前三步，作者提示优先，无动画、越过露出的下沿或已经答出都不演示', true);
const mark = content.pages.find(p => p.printed === 76)!.page;
const reading = { page: mark + 5, pages: [mark + 5, mark + 14] as [number, number] };
const ask = (speech: string, list = methods) => matchHomework(content, list, { speech, mark, reading }).map(x => x.item.method);
const oral = '我写了六八四十八，七八五十四，怎么用前一格检查？';
const expected = ['跳八', '添减一组'];
assert.deepEqual(ask(oral), expected);
assert.deepEqual(ask('6 × 8 = 48  7 × 8 = 54'), expected);
assert.deepEqual(ask('我会六个八，想推七个八'), expected);
const focused = matchHomework(content, methods, { mark, speech: '怎么用前一格查？', photos: [{ label: '第2题', text: '7×8=54' }] });
assert.deepEqual(focused.map(h => h.item.method), expected);
assert.match(focused[0].why, /第2题和口述/);
assert.deepEqual(ask('我会六八，七八忘了'), expected);
assert.equal(ask('想用数轴跳八这个办法')[0], '跳八');
assert.deepEqual(ask(oral, methods.map(({ prep: _prep, ...m }) => m)), expected);
assert.deepEqual(ask('7的乘法口诀'), ['添七']);
assert.deepEqual(ask('18张贴纸每3张一份，能分几份？'), []);
assert.deepEqual(ask('18张贴纸平均分给3人，每人几张？还没学除法'), []);
assert.deepEqual(ask('54，7，8'), []);
assert.deepEqual(ask('23+18=31'), []);
assert.equal(ask('56÷8怎么用乘法检查？')[0], '想乘法');
assert.deepEqual(ask('56÷8怎么查？还没学除法'), []);
assert.deepEqual(ask('还没学乘法，怎么算八个七？'), []);
assert.deepEqual(ask('7×8=56，已经全对了'), []);
assert.deepEqual(ask('七八五十四，不讲了'), []);
assert.deepEqual(matchHomework(content, methods, { mark, speech: '56÷8怎么查？', restrictions: '还没学除法' }), []);
assert.deepEqual(matchHomework(content, methods, { mark, speech: '', pending: true, restrictions: '暂时不用乘法' }), []);
check('口述、照片和旧稿都按因数找原例，不按写错的得数或最近预习的课找', true);

const group = '每两袋一份', share = '一轮各放一个';
const pairs: GuideMethod[] = [
  { page: 1, zone: 'a', kind: 'example', method: '圈', name: group, speech: '每两袋圈起来，数圈数。' },
  { page: 2, zone: 'b', kind: 'example', method: '摆', name: share, speech: '第一轮每人给一个。' },
  { page: 3, zone: 'c', kind: 'example', method: '除', name: '从乘法想商', speech: '用除法求商。' },
];
const give = '18张贴纸，平均分给3人，每人几张？', packUp = '18张贴纸，每3张一份，能分几份？';
for (const [speech, want] of [[give, share], [packUp, group], ['分成3份，一份有多少？', share],
  ['每人3张，能分给几个人？', group], ['3张一份，能分成多少份？', group], [give + '我写了18÷3=6', share]]) {
  const hits = matchHomework({ lessons: [] }, pairs, { speech, mark: 2, reading: { pages: [3, 3] }, scope: '还没学除法' });
  assert.deepEqual(hits.map(h => h.item.name), [want]);
}
assert.equal(matchHomework({ lessons: [] }, pairs, { speech: give + '我写了18÷3=6', mark: 2 })[0].item.name, share);
assert.deepEqual(matchHomework({ lessons: [] }, pairs, { speech: '', photos: [{ label: '第1题', text: give }, { label: '第2题', text: packUp }] })
  .map(h => h.item.name).sort(), [share, group].sort());
const directions = [1, 2].map(page => ({ ...pairs[0], page, zone: '图' + page, name: '先看方向标', speech: '看地图。' }));
const first = matchHomework({ lessons: [] }, directions, { speech: '地图上的东面', reading: { pages: [1, 2], page: 2 } })[0];
assert.equal(first.item.page, 2);
assert.match(first.why, /最近翻到/);
check('同数两问分别找按份圈和轮流摆，最近翻阅只给相关的讲法加权', true);

const home = await mkdtemp(join(tmpdir(), 'cotutor-homework-methods-'));
process.env.HOME = home;
writeKeys(home, { payg: 'sk-test' });
const fake = await startFakeTeacher(), tts = await startFakeTts();
process.env.COTUTOR_TTS_ENDPOINT = tts.url;
process.env.COTUTOR_BRAIN_ENDPOINT = fake.baseURL;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { bookIndex, pdfIdentity } = await import('../src/memory/textbook-pdf.ts');
  const { installZonePack } = await import('../src/memory/textbook-install.ts');
  const { changeSchoolProgress, readSchoolProgress } = await import('../src/memory/school-progress.ts');
  const { rememberBook, lastSpot } = await import('../src/runtime/journal/book-last.ts');
  const { packDryRun } = await import('../src/runtime/runner.ts');
  const { readRunFile } = await import('../src/runtime/journal/store.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const now = new Date(2026, 11, 12, 16, 30), date = '2026-12-12', tutor = 'math-tutor', activity = { name: '检查作业', params: {} };
  const { root } = await initWorkspace({ slug: 'methods', grade: 2, now, dir: join(home, 'ws') });
  const config = join(root, 'cotutor.json'), cfg = JSON.parse(await readFile(config, 'utf8'));
  cfg.runtimes = FAKE_RUNTIMES;
  delete cfg.tutors[tutor].runtime;
  await writeFile(config, JSON.stringify(cfg));
  const ws = loadWorkspace(root), dir = ws.paths.textbooks, book = '数学二年级上册-人教版.pdf', cache = join(root, '.cotutor', 'textbooks');
  await mkdir(dir, { recursive: true });
  const titles = ['按份圈', '轮流分', '8的乘法口诀', '练一练', '用口诀求商'];
  const printed = [31, 33, 75, 76, 81], sample = methods.find(m => m.method === '跳八')!, add = methods.find(m => m.method === '添减一组')!;
  const guides = [pairs[0], pairs[1], sample, add, pairs[2]];
  await writeFile(join(dir, book), makePdf(titles.map((_, i) => ['PAGE' + i])));
  const id = await pdfIdentity(join(dir, book)), ix = (await bookIndex(dir, cache, book))!;
  const dry = async (text: string, params = {}, from: 'kid' | 'system' = 'kid') =>
    (await packDryRun(ws, tutor, { from, at: now, text, activity: { ...activity, params } })).pack;
  assert.equal((await dry(oral)).bookMethods, undefined);
  const c = {
    source: { sha256: id.sha256, bytes: id.bytes, pages: titles.length }, layout: 'math', extractor: ix.v, revision: 1, toc: [],
    lessons: titles.map((title, i) => ({ title, unit: null, no: null, kind: 'lesson', from: printed[i], to: printed[i], pages: [i + 1, i + 1] })),
    pages: ix.pages.map((p, i) => ({ page: i + 1, name: String(printed[i]), kind: '正文', printed: printed[i], base: jsonDigest(p),
      zones: [{ id: 'q' + i, kind: guides[i].kind, label: '例题', box: [0, 0, 1000, 1000], teacher: { note: '私用整题答案' } }] })),
  };
  const base = JSON.stringify({ v: 4, sha256: jsonDigest(c), content: c });
  const pages = parseZonePack(base).content.pages;
  const sources = pages.map((p, i) => {
    const m = guides[i], zone = p.zones[0];
    const full = { say: m.speech.slice(0, 170) + '示范稿完整答案。' };
    const explanation = m === sample ? { targets: flowers.targets, practiceBottom: 500, methods: [
      { ...jump, steps: [...jump.steps.slice(0, 3), full] }, { id: '别法', name: '别的讲法', steps: [answer] },
    ] } : { methods: [{ id: m.method, name: m.name, steps: [full] }] };
    const q = { page: p.page, zone: zone.id, anchor: guideAnchor(p, zone), prep: m.prep && [m.prep], explanation };
    return { name: zone.id, text: JSON.stringify(q) };
  });
  const bad = JSON.parse(sources[2].text);
  bad.prep[0].method = '别题';
  assert.throws(() => compileGuideUnit(base, [{ name: '坏', text: JSON.stringify(bad) }]), /备课讲法不存在/);
  const pack = compileGuideUnit(base, sources);
  const zone = { ...pack.content.pages[2].zones[0], label: '例题', say: undefined, children: undefined };
  assert.ok(zone.teacher?.prep?.length);
  assert.equal(zonesKidPage({ page: 3, zones: [zone] }).zones[0].teacher, undefined);
  const sheet = [ix.pages[2]];
  const blocks = zoneBlocks(sheet, [{ page: 3, zones: [{ ...zone, teacher: { prep: zone.teacher.prep } }] }], 'math');
  assert.ok(blocks.length);
  assert.deepEqual(bookTeacherLines(sheet, bookSheets(sheet), blocks, [[0, 0, 1000, 1000]]), []);
  const repeated = [...zone.teacher.prep, ...zone.teacher.prep];
  assert.match(zonePageProblems({ page: 3, zones: [{ ...zone, teacher: { prep: repeated } }] }).join(), /重复/);
  await installZonePack(ws, JSON.stringify(pack));
  const installed = (await bookIndex(dir, cache, book))!;
  const unmarked = (await dry(oral)).bookMethods!;
  assert.ok(unmarked[0].includes(sample.name));
  assert.doesNotMatch(unmarked.join(), /可演示/);
  await writeFile(join(dir, book.replace('.pdf', '.md')), '---\ncotutor: textbook\nsubject: 数学\nsemester: 二年级上\n---\n## 8的乘法口诀\n### 口径\n用花瓣做示范。\n');
  const change = await changeSchoolProgress(root, installed, { source: id.sha256, revision: 0, mark: { page: 4 } }, date);
  assert.equal(change.status, 200);
  await rememberBook(ws, book, titles[4], now, undefined, titles[4] + '@5', id.sha256);
  const before = await lastSpot(ws, book);
  const out = await dry(oral);
  assert.match(out.schoolProgress!, /第76页/);
  assert.match(out.readingPosition!, /第81页/);
  assert.equal(out.textbook, undefined);
  assert.match(out.bookMethods![0], /第75页.*数轴跳八.*等孩子算下一格/);
  assert.match(out.bookMethods![0], /可演示 1.*原例前3步.*从八再跳八/);
  assert.match(out.bookMethods![1], /第76页.*添一组/);
  assert.doesNotMatch(out.bookMethods![1], /可演示/);
  assert.doesNotMatch(out.bookMethods!.join(), /完整答案|私用整题|七八五十六|求商/);
  const scope = (await dry('帮我看看', { 范围: '8的乘法口诀' })).bookMethods!;
  assert.match(scope[0], /第75页/);
  assert.doesNotMatch(scope.join(), /可演示/);
  assert.doesNotMatch((await dry('我忘了乘法口诀')).bookMethods!.join(), /可演示/);
  assert.equal((await dry(oral, {}, 'system')).bookMethods, undefined);
  assert.equal((await dry('全对了', { 范围: '8的乘法口诀' })).bookMethods, undefined);
  assert.equal((await dry('先停一下')).bookMethods, undefined);
  assert.equal(fake.requests.length, 0);
  check('真实安装及干跑区分印刷页和 PDF 页，校验讲法编号并隔离老师的备课内容', true);

  const rel = 'captures/' + date + '/1630-1.jpg';
  await mkdir(join(root, 'captures', date), { recursive: true });
  await writeFile(join(root, rel), jpeg.encode({ data: Buffer.alloc(320 * 280 * 4, 255), width: 320, height: 280 }).data);
  const lines = [
    { full: '8的乘法口诀 6×8=48 7×8=54', box: [120, 100, 850, 180] }, { question: '1', box: [60, 60, 940, 300] },
    { full: give, box: [100, 400, 910, 450] }, { question: '2', box: [60, 340, 940, 530] },
    { full: packUp, box: [100, 650, 910, 730] }, { question: '3', box: [60, 560, 940, 860] },
  ].map(l => JSON.stringify(l)).join('\n');
  let release!: () => void, reads = 0;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  const ctx = createContext(ws, { now: () => now, look: async o => {
    reads++;
    await waiting;
    o.onDelta?.(lines + '\n');
    return { ok: true, text: lines, ms: 10 };
  } });
  const turn = await ctx.runner.send(tutor, { newThread: true, from: 'kid', text: '', activity, photos: [rel] });
  await turn.done;
  const pending = (await readRunFile(ws, tutor, date, turn.job))!;
  assert.match(pending.prompt, /仅按进度备选.*第75页/);
  assert.equal(pending.sources?.bookMethods?.length, 1);
  assert.equal(pending.sources!.bookMethods![0].demoSteps, undefined);
  assert.equal(reads, 1);
  assert.equal(fake.requests.length, 1);
  release();
  await ctx.runner.flush();
  assert.equal(fake.requests.length, 1);
  const follow = async (text: string) => {
    const t = await ctx.runner.send(tutor, { from: 'kid', thread: turn.thread, text });
    await t.done;
    return { job: t.job, run: (await readRunFile(ws, tutor, date, t.job))! };
  };
  const { job, run } = await follow('第一题怎么查？');
  assert.ok(run.prompt.includes('用花瓣做示范'));
  assert.ok(run.prompt.includes('7×8=54'));
  assert.ok(run.prompt.includes('6×8=48 7×8=54'));
  assert.deepEqual(run.sources?.bookMethods?.map(x => x.method), expected);
  assert.match(run.sources!.bookMethods![0].why, /第1张第1题.*书签往前1课/);
  assert.equal(run.sources!.bookMethods![0].source, id.sha256);
  assert.equal(run.sources!.bookMethods![0].page, 3);
  assert.equal(run.sources!.bookMethods![0].printed, 75);
  const source = run.sources!.bookMethods![0];
  assert.equal(source.demoSteps, 3);
  assert.equal(run.sources!.bookMethods![1].demoSteps, undefined);
  const example = await homeworkExample(ws, tutor, now, source);
  assert.equal(example?.file, book);
  assert.equal(example?.name, jump.name);
  assert.equal(example?.printed, 75);
  assert.equal(example?.zonePage.page, 3);
  assert.equal(example?.zonePage.zones.length, 1);
  const clip = example!.zonePage.zones[0].explanation!;
  assert.equal(clip.practiceBottom, 500);
  assert.equal(clip.methods.length, 1);
  assert.deepEqual(clip.methods[0].steps, firstSteps);
  assert.deepEqual(zonePageProblems(example!.zonePage), []);
  assert.doesNotMatch(JSON.stringify(example), /teacher|私用整题|示范稿完整答案|别的讲法|落在五十六|七八五十六/);
  for (const edit of [{ demoSteps: 4 }, { demoSteps: undefined }, { page: 2 }, { printed: 3 }, { zone: 'q1' }, { method: '别法' },
    { name: '别的讲法' }, { source: 'a'.repeat(64) }, { generation: '旧' }, { file: '别册.pdf' }]) {
    assert.equal(await homeworkExample(ws, tutor, now, { ...source, ...edit }), null);
  }
  assert.equal(await homeworkExample(ws, 'chinese-tutor', now, source), null);
  check('读取时复核讲稿出处和可放步数，只留单题单讲法及用到的动画位置', true);
  const dev = await route('GET', '/api/conversations/' + tutor + '/' + date + '/raw/' + job, ctx);
  assert.equal(dev.status, 200);
  assert.ok(JSON.stringify(dev.json).includes('书签往前1课'));
  const second = (await follow('第二题呢？')).run;
  assert.deepEqual(second.sources!.bookMethods!.map(x => x.name), [share]);
  assert.doesNotMatch(second.prompt, /<page |第75页|示范稿完整答案/);
  const third = (await follow('第3题呢？')).run;
  assert.deepEqual(third.sources!.bookMethods!.map(x => x.name), [group]);
  assert.equal((await follow('全对了')).run.sources!.bookMethods, undefined);
  assert.equal((await follow('先停一下')).run.sources!.bookMethods, undefined);
  assert.equal(reads, 1);
  assert.equal(fake.requests.length, 6);
  const getExample = (job: string, slot = 1, thread = turn.thread, audio = false) =>
    route('GET', '/api/kid/homework/example?' + new URLSearchParams({ tutor, date, job, slot: String(slot), thread, audio: audio ? '1' : '0' }), ctx);
  const silentOffer = await follow('第一题怎么查？');
  assert.equal(silentOffer.run.sources!.bookMethods![0].demoSteps, 3);
  assert.equal((await getExample(silentOffer.job)).status, 204);
  const offered = await follow(oral + '想看数花瓣');
  const current = offered.job;
  assert.equal((await getExample(current, 2)).status, 204);
  assert.equal((await getExample(current, 1, '1234-99')).status, 204);
  assert.equal((await getExample(current, 3, turn.thread, true)).status, 204);
  assert.equal((await getExample('../' + current)).status, 204);
  assert.equal(tts.requests.length, 0);
  const meta = await getExample(current);
  assert.equal(meta.status, 200);
  assert.deepEqual(meta.json, example);
  const audio = await getExample(current, 1, turn.thread, true);
  assert.equal(audio.status, 200);
  assert.equal((audio.json as { times: number[][] }).times[0].length, 3);
  assert.equal(tts.requests.length, 1);
  assert.equal(tts.requests[0].voice, cardVoice(ws.config.tutors, tutor));
  assert.equal(tts.requests[0].text, firstSteps.map(s => s.say).join(''));
  const report = { k: 'example', base: PHOTO_PAGE, thread: turn.thread, job: current, slot: 1, done: true };
  await ctx.runner.boardEvent(tutor, date, report);
  await ctx.runner.boardEvent(tutor, date, { ...report, slot: 2, name: '别法', done: false });
  const back = await follow('我想接着算');
  assert.match(back.run.prompt, /课本第75页「.*数轴跳八.*」的演示已放完，已回到作业/);
  assert.doesNotMatch(back.run.prompt, /中途收起|示范稿完整答案/);
  assert.equal((await getExample(current)).status, 204);
  const again = await follow(oral + '想看数花瓣');
  await ctx.runner.boardEvent(tutor, date, { ...report, job: again.job, done: false });
  assert.match((await follow('还想试试')).run.prompt, /演示中途收起了/);
  check('只有老师选中的当轮例题可播，配音停在原例的提问，放完与收起分别带回作业', true);
  const kid = await route('GET', '/api/kid/lesson?tutor=' + tutor + '&date=' + date + '&thread=' + turn.thread, ctx);
  assert.equal(kid.status, 200);
  assert.match(JSON.stringify(kid.json), /作业本/);
  assert.doesNotMatch(JSON.stringify(kid.json), /bookMethods|等孩子算下一格|私用整题答案/);
  assert.deepEqual((await readSchoolProgress(root, id.sha256)).current, { page: 4, on: date });
  assert.deepEqual(await lastSpot(ws, book), before);
  check('原图先交付，认字不另起一轮，点名时只取所在题，工作台能查出处，作业本、翻阅和书签不动', true);

  assert.equal((await changeSchoolProgress(root, installed, { source: id.sha256, revision: 1, mark: { page: 2 } }, date)).status, 200);
  assert.equal(await homeworkExample(ws, tutor, now, source), null);
  const ahead = (await dry(oral)).bookMethods!;
  assert.match(ahead[0], /书签以后/);
  assert.doesNotMatch(ahead.join(), /可演示/);
  assert.equal((await changeSchoolProgress(root, installed, { source: id.sha256, revision: 2, mark: { page: 4 } }, date)).status, 200);
  assert.ok(await homeworkExample(ws, tutor, now, source));
  await rememberBook(ws, book, titles[2], new Date(now.getTime() - 15 * 86400_000), undefined, titles[2] + '@3', id.sha256);
  assert.equal((await dry(oral)).readingPosition, undefined);
  await rememberBook(ws, book, titles[2], now, undefined, titles[2] + '@3', id.sha256);
  assert.match((await dry(oral)).readingPosition!, /第75页/);
  await rememberBook(ws, book, titles[2], now, undefined, titles[2] + '@3', 'a'.repeat(64));
  assert.equal((await dry(oral)).readingPosition, undefined);
  const updated = structuredClone(pack);
  updated.content.revision++;
  updated.content.pages[2].zones[0].explanation!.methods[0].name = '从数轴跳八开始';
  updated.sha256 = jsonDigest(updated.content);
  await installZonePack(ws, JSON.stringify(updated));
  assert.equal(await homeworkExample(ws, tutor, now, source), null);
  assert.match((await dry(oral)).bookMethods![0], /从数轴跳八开始/);
  await writeFile(join(dir, book), makePdf([['ANOTHER']]));
  const revised = await dry(oral);
  assert.equal(revised.readingPosition, undefined);
  assert.equal(revised.bookMethods, undefined);
  assert.match(revised.schoolProgress!, /尚未标记/);
  check('旧翻阅过期，同课重访刷新，重装讲稿即时切换，同名换版不沿用讲法', true);
} finally {
  await Promise.all([fake.close(), tts.close()]);
  await rm(home, { recursive: true, force: true });
}
done();
