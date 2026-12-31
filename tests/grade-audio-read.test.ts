/**
 * 用自造的跨页识字表、正文和独立 MP3 帧检查孩子端的已审配音及句内翻页。
 * 同一个「教」在两课读音不同。要验认字栏、附表点读和预取后浏览器截出的字节。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tongbianPages } from './_book.ts';
import { startFakeTts } from './_fake-tts.ts';
import { keysHome } from './_keys.ts';
import { bookLessonKey, cardVoice, GradeAudioManifestSchema, type GradeAudioManifest } from '../src/schema/index.ts';
import { readAudioPack } from '../src/app/grade-audio.ts';
import { approvedReading } from '../src/app/http/grade-reading.ts';
import { buildBookIndex } from '../src/memory/textbook-index.ts';
import { materializePack, parseZonePack } from '../src/memory/textbook-pack.ts';
import { vaultZonesDir, writeZonePages } from '../src/memory/textbook-zones.ts';
import { listReadingHint } from '../src/media/tts-reading.ts';
import type { TableAudio } from '../src/app/http/table-audio.ts';

const digest = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');
const id = (bytes: Buffer) => digest(bytes).slice(0, 24);
function frames(n: number, marker: number) {
  const frame = Buffer.alloc(480);
  frame.set([0xff, 0xf3, 0xe4, 0xc0]);
  frame[479] = marker;
  return Buffer.concat(Array(n).fill(frame));
}
const old = frames(18, 1), gap = frames(6, 0), other = frames(23, 2);
const original = Buffer.concat([old, gap, other]);
const home = keysHome();
process.env.HOME = home;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { readManifest, writeManifest } = await import('../src/app/cli/shipped.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { gradeAudioState } = await import('../src/app/member/grade-audio.ts');
const fake = await startFakeTts({ mp3: original });
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { root } = await initWorkspace({ slug: 'reader', dir: join(home, 'ws') });
  const ws = loadWorkspace(root), ctx = createContext(ws), tutor = 'chinese-tutor';
  const pdf = Buffer.from('%PDF-1.4 synthetic anthology'), title = '语文二年级上册';
  const sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
  const base = buildBookIndex(tongbianPages(), { title, sha, file: title + '.pdf' });
  const pack = parseZonePack(await readFile(new URL('fixtures/anthology.zones.json', import.meta.url), 'utf8'));
  const { index, pages } = materializePack(pack, base);
  // 合篇最后一行模拟跨行丢了顿号的认字栏。从单首进入时也要用合篇的第 2 课。
  const lesson = index.lessons.find(l => l.title === '古诗两首')!;
  lesson.no = '2';
  const zones = pages.find(p => p.page === 2)!.zones;
  const garden = pages.find(p => p.page === 3)!.zones[0];
  garden.say = '语文园地';
  const column = zones.at(-1)!;
  Object.assign(column, { kind: 'group', role: 'characters', label: '认字栏', say: '教种' });
  // 这段字序恰好与第 1 课相同，也不能套用另一课「教」的拼音。
  const different = zones.at(-2)!;
  Object.assign(different, { kind: 'group', role: 'characters', label: '另一栏', say: '教、花叶' });
  const say = (entry = lesson, meta = false, z = column.id) => route('GET', '/api/kid/textbook/say?' +
    new URLSearchParams({ b: index.file, tutor, p: '2', e: bookLessonKey(entry), z, meta: meta ? '1' : '0' }), ctx);
  const machine = join(root, '.cotutor'), cache = join(machine, 'textbooks');
  await mkdir(ws.paths.textbooks, { recursive: true });
  await mkdir(cache, { recursive: true });
  await writeFile(join(ws.paths.textbooks, index.file), pdf);
  await writeFile(join(cache, sha + '.json'), JSON.stringify(index));
  await writeZonePages(vaultZonesDir(ws.paths.textbooks, sha), index, pages, 'pack');
  const e = bookLessonKey(index.lessons.find(l => l.title === '识字表')!);
  const read = (params: Record<string, string> = {}) => route('GET', '/api/kid/textbook/read?' +
    new URLSearchParams({ b: index.file, tutor, p: '5-6', e, unit: '1', ...params }), ctx);
  const stream = async (audio: string) => readFile((await route('GET', '/api/kid/reading/' + audio + '.mp3', ctx)).file!);

  // 只在临时家庭切换清单。音色和原件取当前配置，避免测试依赖某个出厂音色。
  const shipped = await readManifest(root);
  const voice = cardVoice(ws.config.tutors, tutor)!;
  const table = '识字表', label = '阅读第2课', words = [['教', 'jiao4'], ['种', 'zhong3']];
  const groupSha256 = digest(JSON.stringify([table, label, words]));
  let rev = 0;
  const install = async (clips: Buffer[], changes: Partial<GradeAudioManifest> = {}) => {
    const manifest: GradeAudioManifest = {
      version: 1, grade: 2, revision: ++rev, bookSha256: digest(pdf), voice, reviewedAt: '2026-12-22T11:00:00+08:00',
      items: clips.map((clip, i) => ({ table, label, index: i, groupSha256, text: words[i][0], py: words[i][1], sha256: digest(clip) })),
      ...changes,
    };
    const text = JSON.stringify(manifest), hash = digest(text), dir = join(machine, 'grade-audio', hash);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'manifest.json'), text);
    for (const clip of clips) await writeFile(join(dir, digest(clip) + '.mp3'), clip);
    const { revision, bookSha256, voice: speaker } = manifest;
    await writeManifest(root, { ...shipped, gradeAudio: [{ name: 'demo', hash, bookSha256, voice: speaker, revision, count: clips.length }] });
    return { manifest, dir };
  };

  const reviewed = frames(25, 3), updated = frames(27, 4), seed = frames(21, 5);
  const partial = await install([reviewed]);
  const first = partial.manifest.items[0];
  await writeFile(join(partial.dir, first.sha256 + '.mp3'), frames(25, 7));
  assert.equal((await read({ item: '0', cached: '1' })).status, 404, '同长损坏的包内录音不能作为已审项');
  assert.equal((await gradeAudioState(ws, digest(pdf)))?.damaged, true);
  for (const mismatch of [
    { bookSha256: digest('另一本书') }, { voice: voice + '-other' },
    { items: [{ ...first, py: 'jiao1' }] },
    { items: [{ ...first, groupSha256: digest(JSON.stringify([table, label, [words[0], ['种', 'zhong4']]])) }] },
  ]) {
    await install([reviewed], mismatch);
    assert.equal((await read({ item: '0', cached: '1' })).status, 404);
  }
  await install([reviewed]);
  assert.equal((await read({ unit: '0', item: '0', cached: '1' })).status, 404, '另一课的「教」不能借用');
  assert.equal((await read({ cached: '1' })).status, 404, '未审齐且未预制时不能以一字冒充整组');
  assert.equal((await gradeAudioState(ws, digest(pdf)))?.damaged, undefined, '未收录不是损坏，换包后不沿用旧提示');
  assert.equal((await read({ item: '1', cached: '1' })).status, 404);
  assert.deepEqual((await read({ item: '0', cached: '1' })).json, { audio: id(reviewed), times: [[0]], end: reviewed.length / 20 });
  assert.deepEqual(await readFile((await read({ item: '0', audio: '1' })).file!), reviewed);
  assert.deepEqual(await stream(id(reviewed)), reviewed);

  const group = async (clips: Buffer[]) => {
    const meta = (await read({ cached: '1' })).json as TableAudio;
    assert.deepEqual(meta.items.map(c => c.audio), clips.map(id));
    const bytes = await stream(meta.audio);
    assert.deepEqual(await readFile((await read({ audio: '1' })).file!), bytes);
    assert.equal(meta.end, bytes.length / 20);
    for (const [i, clip] of meta.items.entries()) {
      assert.equal(meta.times[0][i], clip.offset / 20);
      assert.equal(clip.end, clips[i].length / 20);
      assert.deepEqual(bytes.subarray(clip.offset, clip.offset + clip.length), clips[i]);
      assert.deepEqual(await stream(clip.audio), clips[i]);
      assert.deepEqual((await read({ item: String(i) })).json, { audio: clip.audio, times: [[0]], end: clip.end });
    }
    return bytes;
  };
  await install([updated, seed]);
  const complete = await group([updated, seed]);
  assert.deepEqual(await readFile((await say()).file!), complete, '认字栏沿用整组已审原声和停顿');
  const poem = index.lessons.find(l => l.title === '春雨')!;
  assert.deepEqual((await say(poem, true)).json, { audio: id(complete) }, '单篇也能读到同一课');
  assert.equal(fake.requests.length, 0, '教材包已覆盖的字和整组无须合成');

  // 未预制的组连读时，仅合成缺口。设备无法从未校准的录音按字截取，回到逐字请求。
  await install([reviewed]);
  const mixed = (await read()).json as TableAudio;
  assert.equal(mixed.items, undefined);
  const bytes = await stream(mixed.audio);
  assert.deepEqual(bytes.subarray(0, reviewed.length), reviewed);
  assert.deepEqual(bytes.subarray(mixed.times[0][1] * 20), original);
  assert.deepEqual((await read({ cached: '1' })).json, mixed);
  assert.deepEqual((await say(lesson, true)).json, { audio: mixed.audio });
  assert.deepEqual(fake.requests.map(r => [r.text, r.pronunciation]), [['种', [{ 种: 'zhong3' }]]]);

  // 清掉可再生缓存，模拟这家先预制、后来安装只审过「教」的配音包。
  await rm(ws.dirs.tts, { recursive: true, force: true });
  await writeManifest(root, shipped);
  const fresh = await say();
  assert.equal(fresh.status, 200);
  assert.equal(fake.requests.at(-1)?.instruction, listReadingHint('识字表'));
  assert.deepEqual(Object.assign({}, ...fake.requests.at(-1)!.pronunciation!), { 教: 'jiao4', 种: 'zhong3' });
  assert.equal((await read({ audio: '1' })).file, fresh.file, '未预制时也用识字表的提示词、注音和缓存');
  assert.deepEqual(fake.requests.map(r => r.text), ['种', '教、种']);
  const clips = [old, other], offsets = [0, old.length + gap.length];
  const items = clips.map((c, i) => ({ audio: id(c), offset: offsets[i], length: c.length, end: c.length / 20 }));
  const calibration = { version: 1, text: '教、种', audio: id(original), times: [offsets.map(x => x / 20)], end: original.length / 20, items };
  for (const clip of clips) await writeFile(join(ws.dirs.tts, id(clip) + '.mp3'), clip);
  const file = join(ws.dirs.tts, id(original) + '.table.json');
  await writeFile(file, JSON.stringify(calibration));
  const final = await install([reviewed]);
  assert.deepEqual(await group([reviewed, other]), Buffer.concat([reviewed, gap, other]));
  assert.deepEqual(await readFile((await say()).file!), Buffer.concat([reviewed, gap, other]));
  assert.equal(await readFile(file, 'utf8'), JSON.stringify(calibration), '家里的校准索引仍保留');
  await rm(join(final.dir, final.manifest.items[0].sha256 + '.mp3'));
  assert.equal((await read({ item: '0' })).status, 404, '已审录音丢失时不能重新读旧错音');
  assert.equal((await read()).status, 404, '连读也不回退到旧的预制组');
  assert.equal((await say()).status, 404, '认字栏也不能绕过已审录音');
  assert.equal((await read({ item: '1' })).status, 200, '其余字仍可点读');
  await rm(join(final.dir, 'manifest.json'));
  assert.equal((await read({ item: '0' })).status, 404, '已装清单缺失时不可播放旧缓存');
  assert.equal((await read()).status, 404, '无法核对清单时不能用旧组连读');
  await writeManifest(root, shipped);
  assert.deepEqual(await group(clips), original, '撤下已审包后仍能读取原来的预制组');
  assert.deepEqual(await readFile((await say()).file!), original);
  assert.equal(fake.requests.length, 2);
  assert.equal((await say(lesson, false, different.id)).status, 200);
  assert.equal(fake.requests.length, 3);
  assert.equal(fake.requests[2].text, '教、花、叶');
  assert.equal(fake.requests[2].instruction, listReadingHint('识字表'));
  assert.equal(fake.requests[2].pronunciation, undefined, '字序与本课不符时，保留逐字停顿，不借其他课的注音');

  // 同一页的朗读和单块点读独立匹配，时标只跟着本次验收的录音走。
  const p = { b: index.file, tutor, p: '3-3', e: bookLessonKey(index.lessons.find(l => l.pages[0] === 3)!) };
  const listen = (args: Record<string, string> = {}, context = ctx) => route('GET', '/api/kid/textbook/read?' +
    new URLSearchParams({ ...p, unit: '0', cached: '1', ...args }), context);
  const tap = () => route('GET', '/api/kid/textbook/say?' + new URLSearchParams({ ...p, z: garden.id }), ctx);
  const long = frames(700, 9), short = frames(26, 10), times = [[80, 1200, 4600, 7800, 10800]];
  const request = [[3], '0', null, null, [['比较每组词的意思。', '推开、', '合上。', '拿起、', '放下。']], []];
  const spoken = { scene: 'read' as const, requestSha256: digest(JSON.stringify(request)), sha256: digest(long), times };
  const block = { scene: 'say' as const, requestSha256: digest(JSON.stringify([garden.id, garden.say])), sha256: digest(short) };
  const installed = await install([long, short], { items: [spoken, block] });
  await readAudioPack(installed.dir, 2);
  const local = createContext(ws, { env: { HOME: home } });
  assert.equal(local.bailian.status().ready, false);
  assert.deepEqual(await readFile((await listen({ audio: '1' }, local)).file!), long, '没有百炼和测试配音服务也能取已审录音');
  assert.equal((await listen({ audio: '1' }, local)).cacheControl, 'no-store');
  assert.equal((await tap()).cacheControl, 'no-store');
  const settings = join(root, 'cotutor.json'), originalConfig = await readFile(settings, 'utf8');
  const changed = JSON.parse(originalConfig);
  changed.tutors[tutor].voice = 'other-local-voice';
  await writeFile(settings, JSON.stringify(changed));
  assert.equal((await listen({}, local)).status, 404, '没有相应音色的录音不能套用已审版本');
  await writeFile(settings, originalConfig);
  assert.equal((await listen({}, local)).status, 200);
  assert.equal((await listen({ unit: '1' }, local)).status, 404, '本地没有该段时只报缺音');
  assert.deepEqual((await listen()).json, { audio: id(long), times, end: 16800 }, '旧包没有翻页点时保持原响应');
  assert.deepEqual(await readFile((await listen({ audio: '1' })).file!), long);
  assert.deepEqual(await stream(id(long)), long);
  assert.deepEqual(await readFile((await tap()).file!), short);
  assert.equal((await listen({ unit: '1' })).status, 404);
  const parse = (items: GradeAudioManifest['items']) => GradeAudioManifestSchema.safeParse({ ...installed.manifest, items }).success;
  assert.equal(parse([spoken, spoken]), false);
  assert.equal(parse([{ ...spoken, times: [[9], [8]] }]), false);
  await rm(join(installed.dir, digest(short) + '.mp3'));
  assert.equal((await tap()).status, 404, '已审点读损坏不能取旧缓存');
  assert.equal((await gradeAudioState(ws, digest(pdf)))?.damaged, true);
  const detail = await route('GET', '/api/parent/books/result?file=' + encodeURIComponent(index.file), local);
  assert.equal((detail.json as { gradeAudio: { damaged: boolean } }).gradeAudio.damaged, true, '课本详情提示家长修复');
  assert.equal((await listen({}, local)).status, 200, '一段损坏不影响其他录音');
  await rm(join(installed.dir, digest(long) + '.mp3'));
  assert.equal((await listen({ cached: '0' })).status, 404);
  const wrong = await install([long], { items: [{ ...spoken, times: [[0, 16800]] }] });
  await assert.rejects(readAudioPack(wrong.dir, 2), /时间轴/);
  await install([long], { items: [{ ...spoken, times: [[0]] }] });
  assert.equal((await listen({ cached: '0' })).status, 404, '不允许错行高亮');
  assert.equal((await gradeAudioState(ws, digest(pdf)))?.damaged, true);
  const oversize = await install([long, long], { items: [spoken, { ...first, sha256: digest(long) }] });
  await assert.rejects(readAudioPack(oversize.dir, 2), /大小/);

  // 一句从第 3 页跨到第 4 页，首条标明起读页，第二条才是换页时刻。
  const start = { k: 0, s: 0, at: 80, n: 3 }, next = { ...start, at: 680, n: 4 };
  const turns = [start, next], sentences = [['春雨落在小路上，', '花开了。'], ['小鸟在唱歌。']];
  const across = { ...spoken, times: [[80, 1200], [4600]], turns,
    requestSha256: digest(JSON.stringify([[3, 4], null, null, null, sentences, []])) };
  const approved = await install([long], { items: [across] });
  await readAudioPack(approved.dir, 2);
  const playback = await approvedReading(ws, digest(pdf), voice, [3, 4], new URLSearchParams(), sentences, {});
  assert.ok(playback);
  assert.deepEqual(playback.turns, turns);
  assert.deepEqual(playback.times, across.times);
  assert.deepEqual(await readFile(playback.file), long);
  const later = { k: 1, s: 0, at: 4700, n: 4 };
  assert.ok(parse([{ ...across, turns: [...turns, later, { ...later, at: 6000, n: 5 }] }]));
  for (const bad of [
    [next], [...turns, later], [{ ...start, at: 79 }, next], [start, { ...next, at: 80 }],
    [start, { ...next, at: 1200 }], [start, { ...next, n: 3 }], [start, { ...next, n: 2 }],
    turns.map(t => ({ ...t, k: 2 })), turns.map(t => ({ ...t, s: 2 })),
    [{ ...start, s: 1, at: 1200 }, { ...next, s: 1, at: 4600 }],
  ]) assert.equal(parse([{ ...across, turns: bad }]), false, JSON.stringify(bad));
  const pastEnd = [{ ...start, k: 1, at: 4600 }, { ...next, k: 1, at: 16800 }];
  const late = await install([long], { items: [{ ...across, turns: pastEnd }] });
  await assert.rejects(readAudioPack(late.dir, 2), /时间轴/);
  await install([long], { items: [{ ...spoken, turns }] });
  assert.equal((await listen({ cached: '0' })).status, 404, '翻到请求以外的页时不播放，也不重新合成');
  assert.equal(fake.requests.length, 3);
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
