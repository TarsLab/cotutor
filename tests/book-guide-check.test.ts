/** 用出厂样课核对整册上架、单课试装的不同边界。新题面随包加载，缺失脚本时要在切换前拦下。 */
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkedActivityIndex } from '../src/memory/textbook-activity-index.ts';
import { combineGuideUnits } from '../src/memory/textbook-guide-pack.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { checkGuideRelease } from '../src/lib/textbook.ts';
import { initialFollow } from '../src/schema/book-follow.ts';
import type { PackedZone } from '../src/schema/index.ts';

const sample = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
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
assert.equal(local().dynamic, false);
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
assert.throws(local, /同一个附卷格/);
neighbor.id = neighborId;
assert.throws(() => checkGuideRelease(pack), /完整的 100 页/);

// 同一题号在前一版只给数量，回看仍可编译。新版不能借原题填补用词。
let descriptions = 0;
for (const q of questions) {
  const a = q.teacher!.activity!;
  if (a.layout !== 'reasoning') continue;
  const material = a.poster ?? a.material;
  if (material && 'words' in material) {
    delete material.words;
    descriptions++;
  }
}
assert.equal(descriptions, 6);
assert.throws(local, /第 52 版起须在题稿中给齐/);
c.revision = 51;
assert.equal(local().dynamic, false);

// 第 51 版开始，原图和口诀不再接受缺省。原有题号的第 50 版仍按当时的原图回看。
for (const q of questions) {
  const a = q.teacher!.activity!;
  if ((a.layout === 'illustration' || a.layout === 'multiples') && 'material' in a) delete a.material;
  if (a.layout === 'illustration' && a.task === 'cake') delete a.slices;
}
assert.throws(local, /第 51 版起须在题稿中给齐/);
c.revision = 50;
assert.equal(local().dynamic, false);

// 不依赖整册校验也要从子题识别版本。再把题稿还原为只有格序的旧版。
c.revision = 35;
assert.equal(checkGuideRelease(pack), '0.6.4');
assert.throws(() => checkGuideRelease(pack, '0.6.3'), /播放器版本/);
for (const q of questions) {
  const a = q.teacher!.activity!;
  if (a.layout === 'reasoning') delete a.material;
}
c.revision = 41;
assert.throws(local, /第 41 版起须在题稿中给齐/);
c.revision = 40;
assert.equal(local().dynamic, false);
for (const question of questions) {
  const a = question.teacher!.activity!;
  if (a.layout === 'reasoning') { delete a.relay; delete a.fingers; delete a.poster; }
}
c.revision = 40;
assert.throws(local, /第 40 版起须在题稿中给齐/);
c.revision = 39;
assert.equal(local().dynamic, false);
for (const question of questions) {
  const a = question.teacher!.activity!;
  if (a.layout === 'array' || a.layout === 'meaning' || a.layout === 'multiples') delete a.picture;
  if (a.layout === 'meaning') { delete a.rows; delete a.cols; }
  if (a.layout === 'missing') delete a.equations;
  if (a.layout === 'machine') delete a.machines;
  if (a.layout === 'game') delete a.examples;
}
c.revision = 39;
assert.throws(local, /第 39 版起须在题稿中给齐/);
c.revision = 38;
assert.equal(local().dynamic, false);
c.revision = 35;
assert.equal(checkGuideRelease(pack), '0.6.3');
assert.throws(() => checkGuideRelease(pack, '0.6.2'), /播放器版本/);
for (const q of illustrations) {
  const { groups, fields, anchor, whole, extra, pencil } = q.teacher!.activity!;
  q.teacher!.activity = JSON.parse(JSON.stringify({ layout: 'custom', groups, fields, anchor, whole, extra, pencil }));
}
c.revision = 38;
assert.throws(local, /第 38 版起须指定原图教具/);
c.revision = 37;
assert.equal(local().rows.size, 34);
c.revision = 36;
for (const q of questions) delete q.explanation!.follow;
assert.equal(local().rows.size, 34);
assert.throws(() => checkGuideRelease(pack), /完整的 100 页/);
const legacy = structuredClone(pack);
legacy.content.revision = 35;
assert.equal(checkGuideRelease(legacy, '0.6.1'), '0.6.1');
const old = legacy.content.pages[0].zones.find(q => q.id === '73-4')!;
old.explanation!.follow = initialFollow(old.id, old.explanation!);
assert.equal(checkGuideRelease(legacy), '0.6.2');
assert.throws(() => checkGuideRelease(legacy, '0.6.1'), /播放器版本/);

const q = questions.find(q => q.id === '73-4')!;
const activity = q.teacher!.activity!;
delete q.teacher!.activity;
assert.throws(local, /73-4.*缺少互动配置/);
q.teacher!.activity = activity;
const page = c.pages.find(p => p.printed === 75)!;
const saved = page.zones;
page.zones = saved.filter(q => q.id !== '75-2');
assert.throws(local, /75-2.*缺少互动题/);
page.zones = saved;

c.revision = 37;
assert.throws(local, /73-4.*缺少跟学脚本/);
for (const q of questions) q.explanation!.follow = initialFollow(q.id, q.explanation!);
const first = q.explanation!.follow!.entries[0];
const hit = first.hit;
first.hit = '另一问';
assert.throws(local, /73-4.*跟学触点/);
first.hit = hit;
assert.equal(local().rows.size, 34);

assert.ok('heading' in activity);
activity.heading = '换一种说法。';
assert.equal(local().dynamic, true);
const modified = local().rows.get(q.id);
assert.ok(modified && 'heading' in modified);
assert.equal(modified.heading, activity.heading);
c.revision = 36;
assert.throws(local, /旧版讲词不能用于新题面/);
c.revision = 37;
delete q.explanation!.follow;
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
  const bytes = JSON.stringify({ ...pack, sha256: jsonDigest(c) });
  await assert.rejects(installZonePack(loadWorkspace(root), bytes), /73-4.*缺少跟学脚本/);
  assert.equal(await readFile(pointer, 'utf8'), 'previous');
} finally {
  await rm(home, { recursive: true, force: true });
}
