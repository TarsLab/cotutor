/**
 * 数学跟学的家庭配音与播放。假百炼记录音色和短句，假 Web Audio 检查快划、暂停、
 * 断网和收起途中迟到的声音，不访问真实配音、系统音色或家庭缓存。
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gridFeedback, gridVoice } from '../src/app/http/grid-voice.ts';
import { installedZonesDir } from '../src/memory/textbook-disk.ts';
import { pdfIdentity } from '../src/memory/textbook-pdf.ts';
import { indexQuestions } from '../src/memory/textbook-questions.ts';
import { cardVoice, TutorSchema } from '../src/schema/config.ts';
import type { Workspace } from '../src/schema/workspace.ts';
import { pageCues } from '../src/schema/book-voice-cues.ts';
import { SQUARES_ZONE } from './_book-page76.ts';
import { GridVoice } from '../src/ui/stage/book-grid-voice.ts';
import { guides, PAGE_STARTS } from './_book-current.ts';
import { mathIndexOf } from './_math-book.ts';
import { startFakeTts } from './_fake-tts.ts';
import { keysHome } from './_keys.ts';

const home = keysHome({ payg: 'sk-test', workspaceId: 'test' });
process.env.HOME = home;
const tts = await startFakeTts();
process.env.COTUTOR_TTS_ENDPOINT = tts.url;
const tutors: Workspace['config']['tutors'] = {
  english: TutorSchema.parse({ display: '外教', subject: '英语' }),
  math: TutorSchema.parse({ display: '数学老师', subject: '数学', voice: 'qwen-audio-3.0-tts-plus-longyingsongliu' }),
  'math-tutor': TutorSchema.parse({ display: '数学', subject: '数学' }),
  other: TutorSchema.parse({ display: '另一位数学老师', subject: '数学', enabled: false, voice: 'off' }),
};
const src = { b: '数学.pdf', generation: randomUUID() };
const ws = {
  root: home, sandbox: { from: home, vault: home, forkedAt: new Date().toISOString() },
  paths: { textbooks: home }, config: { tutors }, dirs: { tts: join(home, '声音') },
} as Workspace;
const load = (change: Record<string, string> = {}) => gridVoice(ws, new URLSearchParams({
  ...src, tutor: 'math', zone: SQUARES_ZONE, start: '0', cue: '0', ...change,
}));
try {
  // 原件只提供书名和指纹。使用正式题稿按安装代次落盘，配音须从这份索引取原句。
  const file = join(home, src.b);
  await writeFile(file, '配音测试用书');
  const { sha256 } = await pdfIdentity(file);
  const dir = join(installedZonesDir(home, sha256), '.packages', src.generation);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, '.index.json'), JSON.stringify({ sha256, index: mathIndexOf() }));
  const pack = new URL('./fixtures/math-2a-follow.zones.json', import.meta.url);
  await indexQuestions(home, sha256, dir, JSON.parse(await readFile(pack, 'utf8')).content.pages);
  const invalid: Record<string, string>[] = [
    { peek: '1' }, { peek: '1', cue: '', b: '数学.pdf', generation: '试读' }, { peek: '0' },
    { b: '' }, { generation: '' }, { b: '另一本书.pdf' }, { generation: randomUUID() },
    { tutor: 'english' }, { tutor: 'missing' }, { tutor: 'other' }, { start: '1' }, { zone: 'constructor' },
    { zone: '76-1.9' }, { cue: '' }, { cue: '-1' }, { cue: '500' }, { cue: 'abc' }, { cue: '4', start: '2' },
  ];
  const noSource = new URLSearchParams({ tutor: 'math', zone: SQUARES_ZONE, start: '0', cue: '0' });
  assert.equal((await gridVoice(ws, noSource)).status, 404);
  for (const change of invalid) assert.equal((await load(change)).status, 404);
  const feedback = gridFeedback(ws, 'math', '一起读一读。').voice!;
  assert.equal((await gridVoice(ws, new URLSearchParams({ tutor: 'math', feedback, cached: '1' }))).status, 204);
  assert.equal((await load({ cached: '1' })).status, 204, '查询本地讲稿声音不能合成');
  assert.equal(tts.requests.length, 0);
  for (const [zone, starts] of Object.entries(PAGE_STARTS)) {
    assert.deepEqual([...new Set(starts.flatMap(start => pageCues(zone, start, guides[zone])))], pageCues(zone, undefined, guides[zone]));
    assert.deepEqual(pageCues(zone, -1, guides[zone]), []);
  }
  const [first, parallel] = await Promise.all([load(), load({ text: '不能任意配音', voice: '换一个' })]);
  assert.equal(first.status, 200);
  assert.equal(first.cacheControl, 'no-store');
  assert.equal(first.contentType, 'audio/mpeg');
  assert.equal(await readFile(first.file!, 'utf8'), 'fake-mp3:' + tutors.math.voice + ':一');
  assert.deepEqual(first, parallel);
  assert.deepEqual(first, await load());
  assert.deepEqual(first, await load({ cached: '1' }));
  assert.equal(tts.requests.length, 1);
  assert.equal(tts.requests[0].voice, tutors.math.voice);
  assert.equal(tts.requests[0].model, 'qwen-audio-3.0-tts-plus');
  assert.equal((await load({ tutor: 'math-tutor', cached: '1' })).status, 204, '不能用另一音色的缓存');
  assert.equal(tts.requests.length, 1);
  const revoiced = await load({ tutor: 'math-tutor' });
  assert.notEqual(first.file, revoiced.file);
  assert.equal(tts.requests.at(-1)?.voice, cardVoice(tutors, 'math-tutor'));
  tutors.math.voice = cardVoice(tutors, 'math-tutor');
  assert.deepEqual(await load(), revoiced);
  assert.equal(tts.requests.length, 2);
  for (const zone of ['81-2', '82-1']) {
    const start = PAGE_STARTS[zone].at(-1)!;
    const clips = pageCues(zone, start, guides[zone]);
    const result = await load({ zone, start: String(start), cue: String(clips.length - 1) });
    assert.equal(result.status, 200);
    assert.equal(await readFile(result.file!, 'utf8'), 'fake-mp3:' + tutors.math.voice + ':' + clips.at(-1));
  }
  tutors.math.voice = 'fail';
  assert.equal((await load()).status, 204);
} finally {
  await tts.close();
  await rm(home, { recursive: true, force: true });
}

class Source {
  buffer?: { n: number };
  onended?: () => void;
  stopped = false;
  connect() {}
  start() { played.push(this); }
  stop() { this.stopped = true; }
  disconnect() {}
}
const played: Source[] = [];
let resumes = 0, suspends = 0, closed = 0;
class FakeAudio {
  state = 'suspended';
  async resume() { resumes++; this.state = 'running'; }
  async suspend() { suspends++; this.state = 'suspended'; }
  async close() { closed++; }
  async decodeAudioData(data: ArrayBuffer) { return { duration: .32, n: new Uint8Array(data)[0] }; }
  createBufferSource() { return new Source(); }
}
let now = 0;
const timers = new Map<() => void, number>();
function expireTimers() { for (const expire of [...timers.keys()]) expire(); }
const tick = () => new Promise<void>(resolve => setImmediate(resolve));
const fetched: URLSearchParams[] = [];
let release: () => void;
let wait = Promise.resolve();
Object.assign(globalThis, {
  performance: { now: () => now },
  AudioContext: FakeAudio,
  window: {
    setTimeout(fn: () => void, ms: number) { timers.set(fn, ms); return fn; },
    clearTimeout(fn: () => void) { timers.delete(fn); },
  },
  fetch: async (url: string) => {
    const q = new URL(url, 'http://localhost').searchParams;
    fetched.push(q);
    await wait;
    return { status: 200, arrayBuffer: async () => Uint8Array.of(Number(q.get('cue'))).buffer };
  },
});
const squares = guides[SQUARES_ZONE];
const voice = new GridVoice('math', src);
voice.unlock();
assert.equal(resumes, 1);
assert.equal(fetched.length, 0, '开书不会合成');
voice.prepare(SQUARES_ZONE, 0, 0, squares);
voice.prepare(SQUARES_ZONE, 0, 0, squares);
assert.deepEqual(fetched.map(q => q.get('cue')), ['0', '1', '2']);
assert.ok(fetched.every(q => q.get('zone') === SQUARES_ZONE && q.get('start') === '0'));
const first = Promise.all(pageCues(SQUARES_ZONE, 0, squares).slice(0, 11).map(text => voice.speak(text)));
for (let i = 0; i < 11; i++) {
  await tick();
  assert.equal(played.length, i + 1);
  assert.equal(played[i].buffer!.n, i);
  played[i].onended!();
}
await first;
assert.equal(timers.size, 0);

voice.prepare(SQUARES_ZONE, 5, 0, squares);
const cancelled = Promise.all([voice.speak('转了四分之一圈。'), voice.speak('拼成了正方形，五个五。')]);
await tick();
const oldEnd = played.at(-1)!.onended!;
voice.stop();
await cancelled;
assert.equal(played.length, 12);
assert.ok(played.at(-1)!.stopped);
voice.prepare(SQUARES_ZONE, 0, 0, squares);
const next = voice.speak('一');
oldEnd();
await tick();
assert.equal(timers.size, 1);
// Safari 暂停播放、没有 ended 时仍要完成，避免下一步卡住。
expireTimers();
await next;
assert.ok(played.at(-1)!.stopped);
assert.equal(timers.size, 0);
voice.dispose();
await voice.speak('二');
assert.equal(closed, 1);
assert.equal(played.length, 13);

// 提问挂起当下这段音频。提问前排队的和提问时入队的都不能抢答，晚到的 ended 也不能提前换格。
const guided = new GridVoice('math', src);
guided.prepare(SQUARES_ZONE, 0, 0, squares);
const phrase = guided.speak('一');
await tick();
const early = [...timers.keys()][0];
const original = timers.get(early)!;
now += 100;
guided.pause(true);
guided.pause(true);
guided.unlock();
const queued = guided.speak('二');
assert.equal(suspends, 1);
assert.equal(timers.size, 0);
now += 12000;
guided.pause(true, 'review');
guided.pause(false);
assert.equal(guided.isPaused(), true, '问完仍停留在以前的板书');
assert.equal(timers.size, 0);
guided.pause(true);
guided.pause(false, 'review');
assert.equal(guided.isPaused(), true, '翻到底时实时老师还在说话');
early();
assert.equal(played.length, 14);
guided.pause(false);
assert.equal(played.length, 14);
assert.equal(played.at(-1)?.stopped, false);
assert.deepEqual([...timers.values()], [original - 100]);
guided.pause(true);
played.at(-1)!.onended!();
assert.equal(timers.size, 0);
assert.equal(played.length, 14);
guided.pause(false);
expireTimers();
await phrase;
await tick();
assert.equal(played.length, 15);
played.at(-1)!.onended!();
await queued;
assert.equal(timers.size, 0);

// 口诀已念完但得数还要停留一会儿。两次问答之间只扣除画面实际推进的毫秒。
let filled = 0;
guided.after(1450, () => filled++);
for (const elapsed of [750, 100]) {
  now += elapsed;
  guided.pause(true);
  assert.equal(timers.size, 0);
  now += 9000;
  guided.pause(false);
}
assert.equal(filled, 0);
assert.deepEqual([...timers.values()], [600]);
expireTimers();
assert.equal(filled, 1);
guided.pause(true);
const cancel = guided.after(450, () => filled++);
cancel();
guided.pause(false);
expireTimers();
assert.equal(filled, 1);

// 等配音期间插话，收起或超时后迟到的不能再播。挂起期间收到的那句留到恢复。
for (const action of ['leave', 'timeout', 'pause']) {
  wait = new Promise<void>(resolve => { release = resolve; });
  guided.prepare(SQUARES_ZONE, 5, 0, squares);
  const spoken = guided.speak('转了四分之一圈。');
  assert.deepEqual([...timers.values()], [8500], '首句允许家庭服务用完按需合成的等待时间');
  if (action === 'leave') guided.stop();
  else if (action === 'timeout') expireTimers();
  else guided.pause(true);
  release!();
  await tick();
  assert.equal(played.length, 15);
  if (action === 'pause') {
    guided.pause(false);
    expireTimers();
    assert.equal(played.length, 16);
    played.at(-1)!.onended!();
  }
  await spoken;
  guided.stop();
  assert.equal(timers.size, 0);
}
guided.dispose();

// 交卷时只取老师本次选定的一句。换格、收卷或切去跟学，即使声音稍后到达也不能接着读。
const paper = new GridVoice('math', src);
paper.unlock();
const requests = fetched.length, clips = played.length;
paper.feedback({ text: '没有配置声音。' });
assert.equal(fetched.length, requests);
wait = new Promise<void>(resolve => { release = resolve; });
paper.feedback({ text: '每份五盒。', voice: 'first' });
assert.deepEqual(Object.fromEntries(fetched.at(-1)!), { tutor: 'math', feedback: 'first' });
assert.equal(fetched.length, requests + 1);
paper.stop();
release!();
await tick();
assert.equal(played.length, clips);
paper.feedback({ text: '再看看这道算式。', voice: 'next' });
paper.pause(true);
await tick();
assert.equal(played.length, clips);
paper.pause(false);
expireTimers();
await tick();
assert.equal(played.length, clips + 1);
paper.prepare(SQUARES_ZONE, 0, 0, squares);
assert.ok(played.at(-1)!.stopped);
paper.dispose();
assert.equal(timers.size, 0);

// 没走跟学，从空格进来，第一次交卷时实时问答还没结束。先取讲评，恢复后才出声、翻组。
const direct = new GridVoice('math', src);
const before = played.length;
direct.pause(true);
direct.unlock();
let finished = false;
const feedback = direct.feedback({ text: '这一组全对了！', voice: 'direct' })!.then(() => { finished = true; });
await tick();
assert.equal(fetched.at(-1)?.get('feedback'), 'direct');
assert.equal(played.length, before);
direct.pause(false);
await tick();
assert.equal(played.length, before + 1);
assert.equal(finished, false);
played.at(-1)!.onended!();
await feedback;
assert.ok(finished);
direct.dispose();
assert.equal(timers.size, 0);

// 连着数到第七个空，只预取最后一跳和结论。这一句也要给足开场的合成时间。
const sequence = new GridVoice('math', src);
const at = fetched.length;
sequence.prepare('76-1.5', 22, 6, guides['76-1.5']);
assert.deepEqual(fetched.slice(at).map(q => q.get('cue')), ['6', '7']);
const jump = sequence.speak(pageCues('76-1.5', 22, guides['76-1.5'])[6]);
assert.deepEqual([...timers.values()], [8500]);
await tick();
assert.equal(played.at(-1)?.buffer?.n, 6);
played.at(-1)!.onended!();
await jump;
sequence.dispose();

// 升级后仍按已打开的那一代取词。换句要重新预取，同题同句不重发，也不能把原文放进地址。
const edition = new GridVoice('math', src);
function script(first: string) {
  const follow = structuredClone(squares), entry = follow.entries[0];
  assert.ok(entry.kind === 'grid');
  entry.cues[0] = first;
  return follow;
}
const firstEdition = script('原稿第一句');
const begin = fetched.length;
edition.prepare(SQUARES_ZONE, 0, 0, firstEdition);
edition.prepare(SQUARES_ZONE, 0, 0, firstEdition);
edition.prepare(SQUARES_ZONE, 0, 0, script('新稿第一句'));
assert.deepEqual(fetched.slice(begin).map(q => q.get('cue')), ['0', '1', '2', '0', '1', '2']);
for (const q of fetched.slice(begin)) {
  assert.equal(q.get('b'), src.b);
  assert.equal(q.get('generation'), src.generation);
  assert.equal(q.size, 6);
}
edition.dispose();

// 缺少本题的编排或没打开课本时，不能只凭题号跨代取音。
const withoutScript = new GridVoice('math', src), withoutSource = new GridVoice('math');
const prior = fetched.length;
withoutScript.prepare(SQUARES_ZONE, 0);
withoutSource.prepare(SQUARES_ZONE, 0, 0, squares);
assert.equal(fetched.length, prior);
withoutScript.dispose();
withoutSource.dispose();

// 听数只取这一问的首句。切另一问或退出答卷时，尚在播放的一句不能留下来。
const listen = new GridVoice('math', src);
const last = fetched.length;
const recited = listen.listenNumber('7-1.2', 3);
await tick();
assert.equal(fetched.length, last + 1);
assert.deepEqual(Object.fromEntries(fetched.at(-1)!), {tutor:'math',zone:'7-1.2',start:'3',cue:'0',...src});
const clip = played.at(-1)!;
const nextNumber = listen.listenNumber('7-1.2', 6);
await recited;
assert.ok(clip.stopped);
await tick();
assert.equal(fetched.length, last+2);
assert.equal(fetched.at(-1)?.get('start'),'6');
listen.endNumber();
await nextNumber;
assert.ok(played.at(-1)!.stopped);
listen.dispose();

Object.assign(globalThis, { fetch: async () => { throw new Error('离线'); } });
const silent = new GridVoice('math', src);
silent.prepare(SQUARES_ZONE, 0, 0, squares);
const beat = silent.speak('三');
await tick();
assert.deepEqual([...timers.values()], [320]);
silent.pause(true);
assert.equal(timers.size, 0);
silent.pause(false);
expireTimers();
await beat;
assert.equal(timers.size, 0);
silent.dispose();

// 无合成权限时，预取、交卷反馈也只能查本地。缺失只通知当前句，旧句迟到不恢复播放。
const cached = new GridVoice('chinese', undefined, 'prose-voice', false);
const local: URL[] = [];
Object.assign(globalThis, { fetch: async (url: string) => {
  local.push(new URL(url, 'http://localhost'));
  await wait;
  return { status: 204 };
} });
const guide = [{ text: '公园是一块地方。', query: { line: 'read' } }];
let missing = 0;
cached.open('one', guide);
await cached.speak(guide[0].text, skipBeat => { missing++; skipBeat(); });
assert.equal(missing, 1);
assert.equal(timers.size, 0);
wait = new Promise(resolve => { release = resolve; });
cached.open('two', guide);
const late = cached.speak(guide[0].text, skipBeat => { missing++; skipBeat(); });
expireTimers();
await late;
assert.equal(missing, 2);
cached.open('three', guide);
const leave = cached.speak(guide[0].text, () => missing++);
cached.stop();
release!();
await leave;
await tick();
assert.equal(missing, 2);
cached.feedback({ text: '看看。', voice: 'id' });
assert.equal(local.length, 4);
assert.ok(local.every(url => url.searchParams.get('cached') === '1' && url.pathname.endsWith('/prose-voice')));
cached.dispose();
