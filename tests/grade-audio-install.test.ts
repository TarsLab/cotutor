/**
 * 在临时家庭中让会员服务发布合成的单帧录音。覆盖旧版安装记录、更新与修复，
 * 并检查会员凭据只出现在清单请求中，未登录的本机检查也能独立使用。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GradeAudioRelease } from '../src/schema/grade-audio.ts';
import { GRADE_AUDIO_DIR } from '../src/schema/workspace.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-grade-audio-'));
process.env.HOME = process.env.USERPROFILE = home;
delete process.env.COTUTOR_WORKSPACE;
const { audioDigest: digest, approvedTrack, readAudioPack } = await import('../src/app/grade-audio.ts');
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { gradeAudioCatalog } = await import('../src/app/cli/grade-audio.ts');
const { workspaceGradePack } = await import('../src/app/cli/grades.ts');
const { readManifest, writeManifest, SHIPPED_FILE } = await import('../src/app/cli/shipped.ts');
const { doctorWorkspace } = await import('../src/app/cli/doctor.ts');
const { openSandbox } = await import('../src/app/cli/sandbox.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { syncBookAudio, gradeAudioState, fetchGradeAudio } = await import('../src/app/member/grade-audio.ts');
const { root } = await initWorkspace({ slug: 'kid', dir: join(home, 'kid'), vault: join(home, 'kid-vault'), grade: 2, port: 5210 });
const ws = loadWorkspace(root), initial = await readManifest(root);
const catalog = await gradeAudioCatalog(await workspaceGradePack(root));
const [dep] = catalog;
assert.equal(catalog.length, 12);
assert.equal(new Set(catalog.map(r => r.bookSha256)).size, 12);
const cross = catalog.find(r => r.grade === 6)!;
const { bookSha256, voice, name, minRevision } = dep;
const token = randomBytes(32).toString('base64url');
const path = '/v1/grade-audio/v1/2/' + bookSha256 + '/' + digest(voice) + '.json';
const objects = new Map<string, Buffer>();
const calls: string[] = [];
let release: GradeAudioRelease, bad = '', status = 200;
const server = createServer((req, res) => {
  const url = req.url!;
  calls.push(url);
  if (url === path || url === '/v1/grade-audio/v1/6/' + cross.bookSha256 + '/' + digest(cross.voice) + '.json') {
    assert.equal(req.headers.authorization, 'Bearer ' + token);
    res.writeHead(status, { 'content-type': 'application/json' });
    return res.end(JSON.stringify(status === 200 ? release : { reason: 'membership_expired' }));
  }
  assert.equal(req.headers.authorization, undefined);
  const data = objects.get(url);
  assert.ok(data);
  res.end(bad === url ? Buffer.alloc(data.length) : data);
});
await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok));
const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
process.env.COTUTOR_MEMBER_URL = base;
function file(bytes: Buffer) {
  const sha256 = digest(bytes), key = '/' + sha256;
  objects.set(key, bytes);
  return { url: base + key, sha256, bytes: bytes.length };
}
function publish(revision: number, markers: number[], long = false) {
  const files = markers.map((n, i) => {
    const bytes = Buffer.alloc(480);
    bytes.set([0xff, 0xf3, 0xe4, 0xc0]);
    bytes[479] = n;
    return file(long && i === 1 ? Buffer.concat(Array(700).fill(bytes)) : bytes);
  });
  const items = files.map(({ sha256 }, index) => long && index === 1 ? {
    scene: 'read', requestSha256: digest('课文'), times: [[120, 5600], [13000]], sha256,
  } : ({
    table: '写字表', label: '课堂', index, text: '友', py: 'you3', groupSha256: digest('组'), sha256,
  }));
  const m = { version: 1 as const, grade: 2, voice, revision, bookSha256 };
  const manifest = file(Buffer.from(JSON.stringify({ ...m, items, reviewedAt: '2026-12-22T11:00:00+08:00' })));
  release = { ...m, manifest, name, count: items.length, clips: [...new Map(files.map(f => [f.sha256, f])).values()] };
  return release;
}
const dir = join(root, GRADE_AUDIO_DIR);
// 合成配音对应的真实 PDF 不随测试分发。安装器使用调度器传来的在架复核，缺原件路径另验。
const selected = async () => true;
const sync = () => syncBookAudio(ws, bookSha256, selected);
const shipped = () => readFile(join(root, SHIPPED_FILE), 'utf8');
const checkAudio = async () => (await doctorWorkspace(root, { probeEnv: false })).checks.find(c => c.name === 'gradeAudio.' + name);
try {
  assert.equal(initial.gradeAudio, undefined, '公开包不带录音');
  assert.deepEqual(await gradeAudioState(ws, bookSha256), { revision: 0, count: 0 });
  assert.equal(await sync(), undefined, '无登录不联网');
  const auth = join(home, '.config', 'cotutor', 'member-sessions');
  await mkdir(auth, { recursive: true });
  const credential = join(auth, digest(base) + '.json');
  await writeFile(credential, JSON.stringify({ base, token }), { mode: 0o600 });
  assert.equal(await syncBookAudio(ws, digest('其他版本')), undefined);
  assert.equal(await syncBookAudio(ws, bookSha256), undefined, '未放原件不取审音');
  assert.equal(await syncBookAudio(ws, bookSha256, async () => false), undefined, '课本已撤下不取审音');
  await mkdir(ws.paths.textbooks, { recursive: true });
  await writeFile(join(ws.paths.textbooks, '语文.pdf'), '另一个原件');
  await assert.rejects(fetchGradeAudio(ws, '语文.pdf'), /没有匹配/);
  assert.deepEqual(calls, []);
  const v2 = publish(minRevision, [1, 1]);
  assert.equal((await sync())?.ok, true);
  assert.deepEqual(calls.splice(0), [path, '/' + v2.manifest.sha256, '/' + v2.clips[0].sha256]);
  assert.deepEqual(await gradeAudioState(ws, bookSha256), { revision: minRevision, count: 2 });
  const chinese = ws.config.tutors['chinese-tutor'], current = chinese.voice;
  chinese.voice = '其他音色';
  assert.deepEqual(await gradeAudioState(ws, bookSha256), { revision: 0, count: 0, otherVoice: true, unavailable: true });
  chinese.voice = current;
  const before = await shipped();
  assert.equal((await sync())?.ok, true);
  assert.deepEqual(calls.splice(0), [path], '同版只查发行记录，无需重下');
  assert.equal(await shipped(), before);
  assert.ok((await checkAudio())?.ok);
  const oldDir = join(dir, v2.manifest.sha256);
  const oldFile = join(oldDir, v2.clips[0].sha256 + '.mp3');
  await rm(join(oldDir, 'manifest.json'));
  assert.equal(await approvedTrack(ws, bookSha256, voice, 'read', []), null);
  assert.equal((await gradeAudioState(ws, bookSha256))?.damaged, true, '课堂检测出清单损坏后，家长详情提示修复');
  assert.deepEqual(calls, [], '家长查看本机录音状态不联网');
  await writeFile(oldFile, '坏');
  assert.equal((await checkAudio())?.ok, false);
  assert.equal(await readFile(oldFile, 'utf8'), '坏', '体检只读');
  assert.equal((await sync())?.ok, true);
  assert.equal((await checkAudio())?.ok, true);
  assert.deepEqual(await gradeAudioState(ws, bookSha256), { revision: minRevision, count: 2 }, '同版修复后撤下提示');
  const v3 = publish(minRevision + 1, [1, 2], true);
  assert.ok(v3.clips[1].bytes > 300000);
  bad = '/' + v3.clips[1].sha256;
  assert.equal((await sync())?.ok, false);
  assert.equal(await shipped(), before);
  assert.equal((await checkAudio())?.ok, true);
  bad = '';
  for (const other of [{ name: 'wrong' }, { grade: 3 }, { bookSha256: digest('别册') }, { voice: 'B' },
    { revision: minRevision }, { revision: minRevision - 1 }, { clips: v3.clips.slice(1) }, { count: 3 }]) {
    release = { ...v3, ...other };
    assert.equal((await sync())?.ok, false);
    assert.equal(await shipped(), before);
  }
  calls.length = 0;
  release = v3;
  assert.equal((await sync())?.ok, true);
  assert.deepEqual(calls.splice(0), [path, '/' + v3.manifest.sha256, '/' + v3.clips[1].sha256], '只补变化的 MP3');
  assert.equal((await readAudioPack(oldDir, 2)).hash, v2.manifest.sha256);
  const latest = await shipped();
  release = v2;
  assert.equal((await sync())?.ok, false, '不能降级');
  status = 403;
  assert.equal((await sync())?.ok, false);
  status = 200;
  const clip = objects.get('/' + v3.clips[0].sha256)!;
  const m = { version: 1 as const, grade: 6, bookSha256: cross.bookSha256, voice: cross.voice, revision: 1 };
  const items = [{ scene: 'prose', requestSha256: digest('跟学'), sha256: digest(clip) }];
  const manifest = file(Buffer.from(JSON.stringify({ ...m, items, reviewedAt: '2026-12-22T11:00:00+08:00' })));
  release = { ...m, name: cross.name, count: 1, manifest, clips: [file(clip)] };
  assert.equal((await syncBookAudio(ws, cross.bookSha256, selected))?.ok, true);
  const mixed = await readManifest(root);
  assert.equal(mixed.teachingPack.grade, 2);
  assert.equal(mixed.gradeAudio?.find(x => x.bookSha256 === cross.bookSha256)?.grade, 6);
  assert.equal(mixed.gradeAudio?.length, 2);
  const { checkGradeAudio } = await import('../src/app/cli/grade-audio.ts');
  assert.ok((await checkGradeAudio(root)).every(r => r.valid));
  assert.equal((await gradeAudioState(ws, bookSha256))?.revision, v3.revision);
  const snapshot = await shipped();
  const v4 = publish(minRevision + 2, [1, 2, 1, 3], true);
  const [one, two, three] = v4.clips;
  const combine = (...parts: typeof v4.clips) => ({
    ...file(Buffer.concat(parts.map(p => objects.get('/' + p.sha256)!))), sizes: parts.map(p => p.bytes),
  });
  const head = combine(one, two), rest = combine(three);
  // 块本身可以有合法摘要但与清单中的顺序不同。长度表错误、重复或遗漏均不能覆盖本机版。
  for (const clips of [[combine(two, one), rest], [combine(one, three), combine(two)],
    [head, { ...rest, sizes: [481] }], [head], [head, rest, rest]]) {
    release = { ...v4, version: 2, clips };
    assert.equal((await sync())?.ok, false);
    assert.equal(await shipped(), snapshot);
  }
  release = { ...v4, version: 2, clips: [head, rest] };
  bad = '/' + rest.sha256;
  assert.equal((await sync())?.ok, false);
  assert.equal(await shipped(), snapshot);
  bad = '';
  calls.length = 0;
  assert.equal((await sync())?.ok, true);
  assert.deepEqual(calls.splice(0), [path, '/' + v4.manifest.sha256, '/' + rest.sha256], '复用整块并按摘要去重');
  const v4Dir = join(dir, v4.manifest.sha256);
  assert.equal((await readAudioPack(v4Dir, 2)).manifest.items.length, 4);
  await writeFile(join(v4Dir, two.sha256 + '.mp3'), '损坏');
  assert.equal((await sync())?.ok, true);
  assert.deepEqual(calls.splice(0), [path, '/' + v4.manifest.sha256, '/' + head.sha256]);
  assert.equal((await readAudioPack(v4Dir, 2)).hash, v4.manifest.sha256);
  await writeFile(join(root, '.cotutor', 'shipped.json'), latest);
  await rm(credential);
  assert.equal(await sync(), undefined);
  assert.equal(await shipped(), latest);
  const box = await openSandbox(root);
  assert.deepEqual(await readdir(join(box.root, GRADE_AUDIO_DIR)), [v3.manifest.sha256]);
  const installed = await readManifest(root);
  await writeManifest(root, { ...installed, gradeAudio: [{ ...installed.gradeAudio![0], hash: '../不安全' }] });
  await assert.rejects(readManifest(root), /gradeAudio/);
} finally {
  server.close();
  await rm(home, { force: true, recursive: true });
}
