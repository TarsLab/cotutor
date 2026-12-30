/** 用互动样课核对整册上架、单课试装的不同边界。新题面随包加载，缺失脚本时要在切换前拦下。 */
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guidanceFor } from '../src/schema/book-guidance.ts';
import { checkedActivityIndex } from '../src/memory/textbook-activity-index.ts';
import { combineGuideUnits } from '../src/memory/textbook-guide-pack.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { checkGuideRelease } from '../src/lib/textbook.ts';
import { practiceSummary } from '../src/runtime/journal/book-grade-rules.ts';
import { GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import type { PackedZone, Zone } from '../src/schema/index.ts';

const sample = new URL('./fixtures/math-2a-follow.zones.json', import.meta.url);
const pack = parseZonePack(await readFile(sample, 'utf8'));
const c = pack.content;

// 本地编稿把讲解追加到已有题区，会员端先解析各单元再合包，解析会改变 JSON 字段顺序。
const unit = structuredClone(pack);
function appendScript(q: PackedZone) {
  if (q.explanation) {
    const script = q.explanation;
    delete q.explanation;
    q.explanation = script;
  }
  q.children?.forEach(appendScript);
}
for (const page of unit.content.pages) page.zones.forEach(appendScript);
unit.sha256 = jsonDigest(unit.content);
const downloaded = parseZonePack(JSON.stringify(unit));
assert.deepEqual(downloaded.content, unit.content);
const combine = (u: typeof pack) => combineGuideUnits([u], c.source.sha256, c.extractor, c.revision);
const localBook = combine(unit), memberBook = combine(downloaded);
assert.equal(localBook.sha256, memberBook.sha256, '本地和会员安装同一修订不能产生不同的摘要');
assert.equal(JSON.stringify(localBook), JSON.stringify(memberBook));
const questions: PackedZone[] = [];
function visit(q: PackedZone) {
  if (q.teacher?.activity) questions.push(q);
  q.children?.forEach(visit);
}
for (const page of c.pages) page.zones.forEach(visit);
const local = () => checkedActivityIndex(c, false);
assert.equal(local().rows.size, 34);
// 孩子课页先拿公开题面，逐问的跟学稿和教师备课不夹带在摘要里。
const unpack = ({ label, say, children, ...z }: PackedZone): Zone =>
  ({ ...z, label: z.id, children: children?.map(unpack) });
const summary = practiceSummary(c.pages.filter(p => !p.fallback).map(p => ({ page: p.page, zones: p.zones.map(unpack) })));
assert.deepEqual(summary.practiceZones.sort(), questions.map(q => q.id).sort());
assert.equal(Object.values(summary.activities).reduce((n, p) => n + p.starts.length, 0), 168);
assert.doesNotMatch(JSON.stringify(summary), /"teacher"|"teaching"|"answers"|"feedback"|"prep"|"speech"|"follow"/);
const illustrations = questions.filter(q => q.teacher?.activity?.layout === 'illustration');
assert.equal(illustrations.length, 13);
const firstPicture = illustrations[0].teacher!.activity!;
assert.ok(firstPicture.layout === 'illustration');
firstPicture.printed++;
assert.throws(local, /原图题页码与底页不符/);
firstPicture.printed--;
const keys = illustrations.find(q => q.teacher?.activity?.layout === 'illustration' && q.teacher.activity.task === 'keys')!;
const originalId = keys.id;
keys.id = '长'.repeat(41);
assert.throws(local, /无法保存附卷笔迹/);
keys.id = originalId;
const neighbor = illustrations.find(q => q.teacher?.activity?.layout === 'illustration' && q.teacher.activity.task === 'grid')!;
const neighborId = neighbor.id;
neighbor.id = keys.id.replace('.', '-');
const prior = neighbor.teacher!.guidance!;
neighbor.teacher!.guidance = guidanceFor(neighbor, prior.diagram);
assert.throws(local, /同一个附卷格/);
neighbor.id = neighborId;
neighbor.teacher!.guidance = prior;
assert.throws(() => checkGuideRelease(pack), /完整的 100 页/);

// 同一题号也只能使用本次随书交付的原图、用词和教学条件。每次只删一项，确保逐题报错。
for (const [id, field] of [
  ['73-4', 'picture'],
  ['73-4', 'material'],
  ['76-1.2', 'material'],
  ['79-1.3', 'slices'],
  ['78-1.1', 'relay'],
  ['78-1.2', 'material'],
  ['78-2', 'fingers'],
  ['80-1.2', 'poster'],
  ['81-3.1', 'cols'],
  ['81-3.3', 'equations'],
  ['82-2.2', 'machines'],
  ['82-3', 'examples'],
] as const) {
  const teacher = questions.find(q => q.id === id)!.teacher!;
  const saved = teacher.activity!;
  teacher.activity = structuredClone(saved);
  assert.ok(Reflect.deleteProperty(teacher.activity, field));
  assert.throws(local, new RegExp(id + '.*(题面|参数|编排|原图|题型)'), id + ' 缺 ' + field);
  teacher.activity = saved;
}
const poster = questions.find(q => q.id === '80-1.2')!.teacher!.activity!;
assert.ok(poster.layout === 'reasoning' && poster.poster);
const words = poster.poster.words;
delete poster.poster.words;
assert.throws(local, /80-1.2.*(题面|编排)/);
poster.poster.words = words;
const original = keys.teacher!.activity!;
const { groups, fields, anchor, whole, extra, pencil } = original;
assert.equal(GuideActivitySchema.safeParse({ layout: 'custom', groups, fields, anchor, whole, extra, pencil }).success, false);

const q = questions.find(q => q.id === '73-4')!;
const activity = q.teacher!.activity!;
delete q.teacher!.activity;
assert.throws(local, /73-4.*缺少互动配置/);
q.teacher!.activity = activity;
const page = c.pages.find(p => p.printed === 75)!;
const saved = page.zones;
page.zones = [];
assert.throws(local, /75 页缺少互动题/);
page.zones = saved;

const follow = q.explanation!.follow!;
delete q.explanation!.follow;
assert.throws(local, /73-4.*缺少跟学脚本/);
q.explanation!.follow = follow;
const withoutStage = structuredClone(follow);
for (const entry of withoutStage.entries) delete entry.stage;
q.explanation!.follow = withoutStage;
assert.throws(local, /73-4.*缺少部分教具编排/);
q.explanation!.follow = follow;
const first = q.explanation!.follow!.entries[0];
const hit = first.hit;
first.hit = '另一问';
assert.throws(local, /73-4.*跟学触点/);
first.hit = hit;
assert.equal(local().rows.size, 34);

assert.ok('heading' in activity);
activity.heading = '换一种说法。';
assert.throws(local, /73-4.*教具编排/);
q.teacher!.guidance = guidanceFor(q);
const modified = local().rows.get(q.id);
assert.ok(modified && 'heading' in modified);
assert.equal(modified.heading, activity.heading);
const home = await mkdtemp(join(tmpdir(), 'cotutor-guide-check-'));
try {
  process.env.HOME = home;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { root } = await initWorkspace({ slug: 'guide', dir: join(home, 'ws') });
  const dir = join(root, 'textbook-zones', c.source.sha256);
  await mkdir(dir, { recursive: true });
  const pointer = join(dir, '.current');
  await writeFile(pointer, 'previous');
  const ws = loadWorkspace(root);
  const data = () => JSON.stringify({ ...pack, sha256: jsonDigest(c) });
  await assert.rejects(installZonePack(ws, data()), /需要签名的整册清单/);
  const sandbox = { from: root, vault: ws.paths.vault, forkedAt: new Date().toISOString() };
  const install = () => installZonePack({ ...ws, sandbox }, data());
  q.explanation!.follow = withoutStage;
  await assert.rejects(install(), /73-4.*缺少部分教具编排/);
  assert.equal(await readFile(pointer, 'utf8'), 'previous');
  delete q.explanation!.follow;
  await assert.rejects(install(), /73-4.*缺少跟学脚本/);
  assert.equal(await readFile(pointer, 'utf8'), 'previous');
} finally {
  await rm(home, { recursive: true, force: true });
}
