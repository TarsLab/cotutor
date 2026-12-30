/** 只用临时签名密钥和合成稿。覆盖版本隔离、重建绑定、跨问拒收、缓存复用和坏件重补。 */
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guideProgramMessage, verifyGuidePrograms } from '../src/schema/guide-programs.ts';
import { GuideReleaseSchema, type GuideRelease, type Zone } from '../src/schema/index.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { splitGuideUnit } from '../src/memory/textbook-guide-parts.ts';
import { prepareGuidePrograms } from '../src/memory/textbook-guide-programs.ts';
import { checkToolFiles, loadTeachingTool, prepareGuideTools, toolIds, toolIndex } from '../src/memory/textbook-guide-tools.ts';
import { compile, judge, sha256 as source } from './_book-teaching-tool.ts';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const pack = parseZonePack(JSON.stringify(compile()));
pack.sha256 = jsonDigest(pack.content);
const raw = Buffer.from(JSON.stringify(pack));
const ref = (data: Buffer) => ({ bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') });
const { baseSha256, questions } = splitGuideUnit(pack);
const unit = { id: 'geometry', title: '图形', ...ref(raw), parts: { v: 1, revision: 1, baseSha256,
  questions: questions.map(({ page, zone, data }) => ({ page, zone, ...ref(data) })) } } as const;
assert.deepEqual(toolIds(pack), ['unregistered-bars', 'shape-input', 'shape-check']);
const script = Buffer.from('input => { throw Error("安装或取件不得执行") }\n');
const contents = [script, Buffer.from('() => ({v:1,state:{}})'), Buffer.from(judge)];
const scripts = toolIds(pack).map((id, i) => ({ id, api: 2 as const, ...ref(contents[i]) }));
const expected = scripts.map(s => s.sha256).sort();
const index = toolIndex(unit.id, pack, scripts)!;
assert.throws(() => toolIndex(unit.id, pack, []), /缺失/);
const rows = JSON.parse(index.toString()).bindings;
assert.deepEqual(rows.map((r: { start: number }) => r.start), [0, 2, 2, 2, 4]);
assert.equal(rows[0].questionSha256, unit.parts.questions[0].sha256);
assert.equal(rows[1].hit, '拉一拉');
const base: GuideRelease = { v: 1, title: '合成', source, extractor: pack.content.extractor, revision: 1,
  commit: 'f'.repeat(40), delivery: 'batch', units: [unit], minCotutor: '0.6.32' };
const release: GuideRelease = { ...base, v: 2, tools: { scripts, indexes: [{ unit: unit.id, ...ref(index) }] } };
release.programSignature = sign(null, guideProgramMessage(release), privateKey).toString('base64');
verifyGuidePrograms(GuideReleaseSchema.parse(release), publicKey);
assert.equal(JSON.parse(guideProgramMessage(base).toString())[0], 'cotutor.guide-programs.v1');
const tools = release.tools!;
const v2 = { ...release, minCotutor: '0.6.17', tools: { ...tools, scripts: [{ ...scripts[0], api: 2 }] } };
assert.ok(GuideReleaseSchema.safeParse(v2).success);
for (const api of [1, 3]) assert.ok(!GuideReleaseSchema.safeParse({ ...v2, tools: { ...tools, scripts: [{ ...scripts[0], api }] } }).success);
for (const invalid of [{ v: 1 }, { tools: undefined }, { minCotutor: '0.6.15' }, { programSignature: undefined },
  { tools: { ...tools, scripts: scripts.concat(scripts) } }, { minCotutor: '0.6.16' },
  { tools: { ...tools, indexes: [{ ...tools.indexes[0], unit: 'other' }] } }])
  assert.equal(GuideReleaseSchema.safeParse({ ...release, ...invalid }).success, false);
for (const changed of [{ revision: 2 }, { tools: { ...tools, scripts: [{ ...scripts[0], id: 'different' }] } },
  { tools: { ...tools, indexes: [{ ...tools.indexes[0], bytes: 1 }] } }, { v: 1, tools: undefined }])
  assert.throws(() => verifyGuidePrograms(GuideReleaseSchema.parse({ ...release, ...changed }), publicKey));

const dir = await mkdtemp(join(tmpdir(), 'cotutor-tool-'));
try {
  await writeFile(join(dir, unit.sha256 + '.zones.json'), raw);
  await assert.rejects(prepareGuidePrograms(dir, pack, [], base), /签名清单/);
  const downloads: string[] = [], batches: string[][] = [];
  const receive = async ({ sha256 }: { sha256: string }) => {
    downloads.push(sha256);
    const i = scripts.findIndex(s => s.sha256 === sha256);
    assert.ok(i >= 0);
    return contents[i];
  };
  receive.prepare = async (files: { sha256: string }[]) => { batches.push(files.map(f => f.sha256)); };
  const local = join(dir, 'tools', tools.indexes[0].sha256 + '.json');
  await prepareGuideTools(dir, pack, release, receive);
  assert.deepEqual(await readFile(local), index);
  const first = await stat(local);
  await prepareGuideTools(dir, pack, release, receive);
  assert.equal((await stat(local)).ino, first.ino);
  assert.deepEqual(downloads.splice(0).sort(), expected);
  assert.deepEqual(batches.splice(0).flat().sort(), expected);
  const zone = pack.content.pages[0].zones[0] as Zone;
  const request = { page: 7, zone, start: 2, slot: 'frame', mode: 'paper' as const };
  assert.equal((await loadTeachingTool(dir, release, request))!.source, script.toString());
  for (const bad of [{ page: 8 }, { slot: 'other' }, { start: 0 }, { start: 4 }, { zone: { ...zone, teacher: undefined } }])
    assert.equal(await loadTeachingTool(dir, release, { ...request, ...bad }), undefined);
  for (const start of [[2, 4], [2, 99], [0, 2], []])
    assert.equal(await loadTeachingTool(dir, release, { ...request, start }), undefined, '不能借同一脚本给未授权的试做放行');
  const wrong = Buffer.from(index.toString().replace('拉一拉', '推一推'));
  // 同长度的坏件或丢件都不能在点题时放行。重新安装时从原单元修复，无须签发索引短链。
  for (const damage of [
    () => writeFile(local, wrong), () => rm(local),
    async () => { await rm(local); await symlink(join(dir, unit.sha256 + '.zones.json'), local); },
  ]) {
    await damage();
    await assert.rejects(checkToolFiles(dir, tools), /改动/);
    await assert.rejects(loadTeachingTool(dir, release, request), /改动/);
    await prepareGuideTools(dir, pack, release, receive);
    assert.deepEqual(await readFile(local), index);
    assert.equal((await loadTeachingTool(dir, release, request))!.source, script.toString());
  }
  // 签名和缓存彼此吻合也不够，索引必须由本次收到的原稿和脚本清单重建出来。
  const other = join(dir, 'tools', ref(wrong).sha256 + '.json');
  for (const entry of [ref(wrong), { ...ref(index), bytes: index.length - 1 }]) {
    const changed = { ...release, tools: { ...tools, indexes: [{ unit: unit.id, ...entry }] } };
    changed.programSignature = sign(null, guideProgramMessage(changed), privateKey).toString('base64');
    verifyGuidePrograms(GuideReleaseSchema.parse(changed), publicKey);
    await assert.rejects(prepareGuideTools(dir, pack, changed, receive), /绑定/);
    await assert.rejects(stat(other), { code: 'ENOENT' });
    await writeFile(other, wrong);
    await assert.rejects(prepareGuideTools(dir, pack, changed, receive), /绑定/);
    await rm(other);
    assert.deepEqual(await readFile(local), index);
  }
  await assert.rejects(prepareGuideTools(dir, pack, { ...release, tools: { ...tools, indexes: [] } }, receive), /绑定/);
  assert.deepEqual(batches, []);
  assert.deepEqual(downloads, []);
  await writeFile(join(dir, 'tools', scripts[0].sha256 + '.js'), Buffer.alloc(script.length));
  await assert.rejects(checkToolFiles(dir, tools), /改动/);
  await assert.rejects(loadTeachingTool(dir, release, request), /改动/);
  await prepareGuideTools(dir, pack, release, receive);
  assert.deepEqual(downloads, [scripts[0].sha256]);
  assert.deepEqual(batches, [[scripts[0].sha256]]);
} finally { await rm(dir, { recursive: true, force: true }); }
