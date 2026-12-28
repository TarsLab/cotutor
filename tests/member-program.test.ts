/**
 * 用已发布的第 14、15 版签名清单验证家庭端自动更新。只模拟目录和存储，不联网也不持有签名密钥。
 * 设置 COTUTOR_TEST_PROGRAM_PDF 和 COTUTOR_TEST_PROGRAM_DIR（A.zones.json、B.zones.json）可加验本地实书。
 */
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { autoUpdateProgram, programRelease } from '../src/app/member/program.ts';
import { firstGuideTarget } from '../src/memory/textbook-install.ts';
import { readZoneBook } from '../src/memory/textbook-zones.ts';
import { activeZoneDir, installedZonesDir } from '../src/memory/textbook-disk.ts';
import { blockGuideRevision, isGuideBlocked, recoverGuide } from '../src/memory/textbook-guide-safety.ts';
import { installProgramPatch, programPatchStatus, rollbackProgramPatch } from '../src/memory/textbook-program-patch.ts';
import { zoneCatalogPath, zoneFile, type Workspace } from '../src/schema/index.ts';
import { verifyProgramManifest, verifyProgramPatch } from '../src/schema/program-patch.ts';
import { record, next } from './_signed-program.ts';

delete process.env.COTUTOR_MEMBER_URL;
assert.deepEqual(verifyProgramManifest(record), record);
for (const change of [
  { revision: 15 }, { v: 2 }, { bytes: 1 }, { sha256: 'a'.repeat(64) }, { minCotutor: '0.6.5' },
  { zone: '61-1.3' }, { source: 'a'.repeat(64) }, { extractor: 21 }, { url: 'override' }, { signature: '' },
]) assert.throws(() => verifyProgramManifest({ ...record, ...change }));
assert.throws(() => verifyProgramPatch(Buffer.alloc(record.bytes), record), /不一致/);
const origin = 'https://cotutor-env-d2g0rrl8m08d46dec.api.tcloudbasegateway.com';
const path = '/v1/storages/object/sign/cotutor-beta/programs/v1/math-2b-p61/files/' + record.sha256;
const url = origin + path + '?token=test';
assert.deepEqual(programRelease({ ...record, url }), { proof: record, url });
for (const other of [url.replace('https:', 'http:'), origin + path, url + '#x',
  url.replace('math-2b-p61', 'other'), url.replace(record.sha256, 'f'.repeat(64)), url.replace('https://', 'https://user@'),
  'https://example.invalid' + path + '?test', 'http://127.0.0.1/file']) {
  assert.throws(() => programRelease({ ...record, url: other }));
}
const root = await mkdtemp(join(tmpdir(), 'member-program-'));
const ws = { root, paths: { textbooks: join(root, '教材') } } as Workspace;
const dir = installedZonesDir(root, record.source);
const guard = { active: dir, current: async () => true };
const calls: (string | number | undefined)[] = [];
let checkRow = next, downloadRow = next, object = Buffer.alloc(next.bytes);
const session = { async programRelease(key: string, check: boolean, current?: number) {
  assert.equal(key, zoneCatalogPath(record.source, record.extractor));
  calls.push(check ? current : 'sign');
  return check ? checkRow : { ...downloadRow, url: url.replace(record.sha256, downloadRow.sha256) };
} };
const update = (revision = 14) => autoUpdateProgram(ws, session, guard, revision);
const live = globalThis.fetch;
try {
  await mkdir(dir, { recursive: true });
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    assert.equal(req.url, url.replace(record.sha256, next.sha256));
    assert.equal(req.headers.has('authorization'), false);
    assert.equal(req.redirect, 'error');
    calls.push('object');
    return new Response(object);
  };
  await update(0);
  assert.deepEqual(calls, [], '没有已装版本时不自动获取转盘');
  await update(15);
  assert.deepEqual(calls.splice(0), [15], '同版只取签名清单');
  checkRow = { ...next, sha256: record.sha256 };
  await assert.rejects(update(), /签名/);
  assert.deepEqual(calls.splice(0), [14]);
  checkRow = next;
  downloadRow = record;
  await assert.rejects(update(), /版本已变化/);
  assert.deepEqual(calls.splice(0), [14, 'sign']);
  downloadRow = next;
  await assert.rejects(update(), /校验/);
  assert.deepEqual(calls.splice(0), [14, 'sign', 'object']);

  const pdf = process.env.COTUTOR_TEST_PROGRAM_PDF, folder = process.env.COTUTOR_TEST_PROGRAM_DIR;
  if (pdf || folder) {
    assert.ok(pdf && folder, '请同时指定 PDF 和两版成品目录');
    await mkdir(ws.paths.textbooks);
    await copyFile(pdf, join(ws.paths.textbooks, '数学二年级下册-人教版.pdf'));
    await installProgramPatch(ws, await readFile(join(folder, 'A.zones.json')), record);
    object = await readFile(join(folder, 'B.zones.json'));
    await assert.rejects(update(), /分块已变化/);
    guard.active = await activeZoneDir(dir);
    assert.equal((await programPatchStatus(ws, record.source))?.revision, 14);
    const sha = (await readZoneBook(dir))!.sha;
    assert.equal(await firstGuideTarget(ws, record.source, sha), undefined, '不能把已装试点当作空册');
    assert.equal(await firstGuideTarget(ws, record.source, sha, 15), undefined, '必须认准本次看到的那版试点');
    assert.equal(await firstGuideTarget(ws, record.source, sha, 14), guard.active);
    const page = join(guard.active, zoneFile('61')), saved = await readFile(page);
    await writeFile(page, Buffer.concat([saved, Buffer.from('\n')]));
    assert.equal(await firstGuideTarget(ws, record.source, sha, 14), undefined, '本地手校不切整册');
    await writeFile(page, saved);
    calls.length = 0;
    await update();
    assert.deepEqual(calls.splice(0), [14, 'sign', 'object']);
    const installed = await programPatchStatus(ws, record.source);
    assert.equal(installed?.revision, 15);
    assert.equal(installed?.rollback?.revision, 14);
    const latest = await activeZoneDir(dir);
    assert.equal(JSON.parse(await readFile(join(latest, '.guide-restore'), 'utf8')).kind, 'program');
    assert.equal(await recoverGuide(ws, record.source), false, '内容健康时不回退');
    await rollbackProgramPatch(ws, record.source, installed!.rollback!.token);
    assert.equal(await activeZoneDir(dir), guard.active);
    assert.equal(await isGuideBlocked(dir, 15, 'program'), true);
    await assert.rejects(installProgramPatch(ws, object, next), /停用/);
    // 还原写好停用标记但未切换指针的中断现场，下一次本机巡检要能接着回退。
    await writeFile(join(dir, '.current'), basename(latest));
    assert.equal(await recoverGuide(ws, record.source), true);
    assert.equal(await activeZoneDir(dir), guard.active);
  } else await blockGuideRevision(dir, 15, 'program');
  await update();
  assert.deepEqual(calls.splice(0), [14], '已回退的新版不能再签发下载地址');
  await update(15);
  assert.deepEqual(calls.splice(0), [undefined], '本机已停用当前版时只查后续修订');
  if (pdf) {
    const previous = await programPatchStatus(ws, record.source);
    await rollbackProgramPatch(ws, record.source, previous!.rollback!.token);
    assert.equal(await programPatchStatus(ws, record.source), undefined);
    await assert.rejects(installProgramPatch(ws, object, next, guard), /分块已变化/);
    assert.equal(await activeZoneDir(dir), dir, '已回到首装前，旧任务不能重新安装');
    console.log('本地签名转盘自动更新、过期任务保护、离线回退与禁止重装通过');
  }
} finally {
  globalThis.fetch = live;
  await rm(root, { recursive: true, force: true });
}
console.log('签名清单、版本绑定、私有下载地址和自动更新保护通过');
