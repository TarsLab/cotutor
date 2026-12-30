/** 第 76 页三图装进临时家庭，家长分讲法试听，作业借例只拿到提示。按帧核对音轨顺序、时钟及无声退路。 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generationId, guideObjectsDir } from '../src/memory/textbook-disk.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { hash } from '../src/memory/textbook-update.ts';
import { homeworkExample } from '../src/runtime/context/homework-methods.ts';
import type { ZonePack } from '../src/schema/index.ts';
import { guideMp3Frames } from '../src/shared/guide-mp3.ts';
import { startFakeTts } from './_fake-tts.ts';
import { guideAudioSample } from './_guide-audio.ts';
import { makePdf } from './_text-pdf.ts';

const { pack, script, objects } = guideAudioSample();
const [main, other] = script.methods;
const clip = (say: string) => script.audio!.clips.find(c => c.textSha256 === hash(say))!;
const frames = (steps: { say: string }[]) => Buffer.concat(steps.map(s => objects.get(clip(s.say).sha256)!));
const first = frames(main.steps);
const id3 = Buffer.alloc(10), info = Buffer.alloc(192);
id3.write('ID3');
info.set([0xff, 0xf3, 0x84, 0xc0]);
info.write('Info', 13);
info.writeUInt32BE(1, 17);
info.writeUInt32BE(main.steps.length, 21);
const raw = Buffer.concat([id3, info, first]), ms = main.steps.length * 24;
assert.deepEqual(guideMp3Frames(raw, ms - 55), { frames: first, ms }, '编码补齐按实播时间算，独立标签和索引不入音轨');
assert.equal(guideMp3Frames(raw, ms + 160), undefined);
assert.equal(guideMp3Frames(raw.subarray(0, -144), ms), undefined, '整帧截断也要核对 Info 帧数');
assert.equal(guideMp3Frames(first.subarray(0, -1), ms), undefined);
assert.equal(guideMp3Frames(Buffer.concat([first, raw]), ms), undefined);
for (const [offset, value] of [[4, 1], [2, 0xe4], [3, 0x04], [144, 0x7f]]) {
  const bad = Buffer.from(first);
  bad[offset] = value;
  assert.equal(guideMp3Frames(bad, ms), undefined);
}

const home = await mkdtemp(join(tmpdir(), 'guide-method-audio-'));
process.env.HOME = home;
const fake = await startFakeTts();
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { bookIndex, pdfIdentity } = await import('../src/memory/textbook-pdf.ts');
  const { installZonePack } = await import('../src/memory/textbook-install.ts');
  const { setLearned } = await import('../src/memory/learned.ts');
  const now = new Date(2026, 11, 12), date = '2026-12-12', tutor = 'math-tutor';
  const { root } = await initWorkspace({ slug: 'guide', grade: 2, now, dir: join(home, 'ws') });
  const ws = loadWorkspace(root), ctx = createContext(ws);
  const dir = ws.paths.textbooks, cache = join(root, '.cotutor', 'textbooks');
  const file = '数学二年级上册-人教版.pdf', pdf = join(dir, file), lesson = '三图@1', zone = '76-1.3';
  await mkdir(dir, { recursive: true });
  await writeFile(pdf, makePdf([['FIRST'], ['SECOND']]));
  const id = await pdfIdentity(pdf), index = (await bookIndex(dir, cache, file))!;
  const question = pack.content.pages.find(p => p.printed === 76)!.zones.find(z => z.id === '76-1')!.children!.find(z => z.id === zone)!;
  const content: ZonePack['content'] = {
    source: { sha256: id.sha256, bytes: id.bytes, pages: 2 }, layout: 'math', extractor: index.v, revision: 1, toc: [],
    lessons: [{ title: '三图', from: 76, to: 77, pages: [1, 2], unit: null, no: null, kind: 'lesson' }],
    pages: index.pages.map(p => ({ page: p.n, name: String(p.n), kind: '正文', printed: p.n + 75, base: jsonDigest(p),
      zones: p.n === 1 ? [{ ...question, label: '三图' }] : [{ id: '77-1', kind: 'problem', label: '第 1 题', box: [0, 0, 1000, 1000] }] })),
  };
  const local = JSON.stringify({ v: 4, content, sha256: jsonDigest(content), audio: pack.audio });
  // 原题附带独立答卷。普通家庭拒绝无签名的程序，只在临时演练目录导入这份音轨样本。
  await assert.rejects(installZonePack(ws, local), /需要签名/);
  const sandbox = { ...ws, sandbox: { from: root, vault: ws.paths.vault, forkedAt: now.toISOString() } };
  await installZonePack(sandbox, local);
  const preview = await route('GET', '/api/parent/books/guides?' + new URLSearchParams({ file, lesson }), ctx);
  const { version } = preview.json as { version: string };
  assert.ok(version);
  const parent = (method: string, extra = {}) => route('GET', '/api/parent/books/guide-read?' +
    new URLSearchParams({ file, lesson, zone, method, version, ...extra }), ctx);
  for (const m of [main, other]) {
    const meta = await parent(m.id, { tutor: '未配置点读' });
    const data = frames(m.steps);
    assert.deepEqual(meta.json, { times: m.steps.map((_, i) => i * 24), end: m.steps.length * 24, audio: hash(data).slice(0, 24) });
    const audio = await parent(m.id, { audio: '1' });
    assert.deepEqual(await readFile(audio.file!), data, '换讲法按原文重新排列帧');
    assert.equal((await route('GET', '/api/kid/reading/' + hash(data).slice(0, 24) + '.mp3', ctx)).status, 404);
  }
  assert.equal((await parent(main.id, { version: '旧版', audio: '1' })).status, 409);

  const installed = (await bookIndex(dir, cache, file, 'installed'))!;
  const generation = generationId(installed)!;
  const get = await route('GET', '/api/kid/textbook/guide?' +
    new URLSearchParams({ b: file, page: '1', id: zone, generation }), ctx);
  assert.equal(get.status, 200);
  assert.doesNotMatch(get.body!.toString(), /textSha256|clips/);
  assert.equal(JSON.parse(get.body!.toString()).methods.length, 2);
  ctx.ws.config.tutors[tutor].hidden = true;
  for (const program of ['0', '1']) {
    const hidden = await route('GET', '/api/kid/textbook/guide?' +
      new URLSearchParams({ b: file, page: '1', id: zone, generation, program }), ctx);
    assert.equal(hidden.status, 404, '撤下后不能用旧地址取讲稿或程序');
  }
  const lines = await route('GET', '/api/kid/textbook/lines?' +
    new URLSearchParams({ b: file, p: '1-2', e: lesson, generation }), ctx);
  assert.equal(lines.status, 200, '旧课还能看原页');
  assert.doesNotMatch(JSON.stringify(lines.json), /"explanation"|"programs"|"clips"|"activities"|"generation"/);
  assert.equal((lines.json as { zones: { zones: { id: string }[] }[] }).zones[0].zones[0].id, zone, '沿用原题区定位旧笔迹');
  ctx.ws.config.tutors[tutor].hidden = false;
  const newer = { ...content, revision: 2 };
  const corrupt = { ...pack.audio, [clip(main.steps[0].say).sha256]: Buffer.alloc(144).toString('base64') };
  await assert.rejects(installZonePack(sandbox, JSON.stringify({ v: 4, content: newer, sha256: jsonDigest(newer), audio: corrupt })), /录音校验/);
  assert.equal(generationId((await bookIndex(dir, cache, file, 'installed'))!), generation, '坏新版不能切代');
  await setLearned(root, id.sha256, { page: 2, y: 1000 }, date, now);
  const source = { file, generation: generationId(installed)!, source: id.sha256, page: 1, printed: 76, zone,
    method: main.id, name: main.name, why: '三图', demoSteps: 1 };
  ctx.runner.homeworkExample = () => homeworkExample(ws, tutor, now, source);
  const kid = (audio: string) => route('GET', '/api/kid/homework/example?' +
    new URLSearchParams({ tutor, date, job: '1234-1', thread: '1234-2', slot: '1', audio }), ctx);
  ctx.ws.config.tutors[tutor].hidden = true;
  assert.equal((await kid('1')).status, 204, '已隐藏的课本不再给旧作业提供例题录音');
  ctx.ws.config.tutors[tutor].hidden = false;
  const visible = await kid('0');
  assert.equal((visible.json as { recorded: boolean }).recorded, true);
  assert.doesNotMatch(JSON.stringify(visible.json), /textSha256|recording|clips/);
  const prefix = frames(main.steps.slice(0, 1)), key = hash(prefix).slice(0, 24);
  assert.deepEqual((await kid('1')).json, { times: [[0]], end: 24, audio: key });
  const heard = await route('GET', '/api/kid/reading/' + key + '.mp3', ctx);
  assert.deepEqual(await readFile(heard.file!), prefix, '拖到底也只能听到提示');

  const path = join(guideObjectsDir(root, id.sha256), 'audio', clip(main.steps[0].say).sha256 + '.mp3');
  await writeFile(path, Buffer.alloc(prefix.length));
  assert.equal((await parent(main.id)).status, 404, '已有拼接缓存也要重验来源');
  assert.equal((await kid('1')).status, 204);
  await rm(path);
  assert.equal((await parent(main.id, { audio: '1' })).status, 404);
  assert.equal(fake.requests.length, 0, '随题录音缺损不调用合成服务');
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
console.log('随题录音分帧、按讲法试听、借例提示停点和离线缺音保护通过');
