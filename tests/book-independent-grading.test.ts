/** 用两行答卷和合成判据验证整题绑定。改行号、改教师稿或把判据换个名字给舞台都不能取到正文。 */
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkIndependentPaper, IndependentGradingSchema, IndependentPaperSchema } from '../src/schema/book-independent.ts';
import { publicData } from '../src/schema/book-sheet.ts';
import { TeachingToolRefSchema } from '../src/schema/book-teaching-tool.ts';
import { ZoneFieldsSchema, type GuideRelease, type Zone, type ZonePage } from '../src/schema/index.ts';
import { compileActivity } from '../src/memory/textbook-activity-index.ts';
import { splitGuideUnit } from '../src/memory/textbook-guide-parts.ts';
import { loadSheetJudges, loadTeachingTool, prepareGuideTools, toolIds, toolIndex } from '../src/memory/textbook-guide-tools.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { hash } from '../src/memory/textbook-update.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { guideAudioSample } from './_guide-audio.ts';

const { pack } = guideAudioSample();
delete pack.audio;
const sheet = pack.content.pages.find(p => p.printed === 74)!;
const q = sheet.zones.flatMap(z => z.children ?? []).find(z => z.id === '74-1.2')!;
sheet.zones = [q];
pack.content.pages = [sheet];
const { page } = sheet, zone = q as Zone, paper = q.teacher!.paper!;
const groups = paper.rows.map(r => r.cells);
const whole = IndependentPaperSchema.parse({ ...paper, whole: true, rows: [
  { ...paper.rows[0], cells: groups.flat(), blanks: paper.rows.flatMap(r => r.blanks) },
] });
checkIndependentPaper(q.id, { ...whole, jointGroups: [false, true] }, groups);
assert.throws(() => checkIndependentPaper(q.id, { ...whole, jointGroups: [true] }, groups), /组数/);
const source = pack.content.source.sha256;
const body = (id: string) => Buffer.from('() => "' + id + '"');
const ref = (data: Buffer) => ({ bytes: data.length, sha256: hash(data) });
const id = 'judge-private';
const grading = IndependentGradingSchema.parse({ v: 1, id, ...ref(body(id)), hints: q.teacher!.grading!.hints, keys: paper.rows.flatMap(r => r.cells.map(() => '教师专用')) });
const teacher = q.teacher = ZoneFieldsSchema.shape.teacher.parse({ ...q.teacher, grading })!;
for (const bad of [{ v: 2 }, { id: 'scene-week' }, { criteria: {} }, { bytes: 131073 }, { keys: [''] }])
  assert.ok(!IndependentGradingSchema.safeParse({ ...grading, ...bad }).success);
for (const name of ['grading', 'hints']) {
  assert.ok(!publicData({ surface: { [name]: {} } }));
  assert.ok(!TeachingToolRefSchema.shape.params.safeParse({ [name]: '教师专用' }).success);
}
const plan = () => compileActivity(page, q, sheet.printed, source);
teacher.grading = undefined;
assert.throws(plan, /缺少随书判据/);
teacher.grading = { ...grading, keys: grading.keys.slice(1) };
assert.throws(plan, /格数/);
teacher.grading = grading;
teacher.paper = undefined;
assert.throws(() => toolIds(pack), /缺少独立答卷/);
teacher.paper = paper;
const kid = () => kidBookLines(source, [], [sheet as ZonePage]);
const before = kid();
assert.doesNotMatch(JSON.stringify([before, plan()]), /教师专用|judge-private|"grading"/);
grading.keys[0] = '教师改稿';
assert.notEqual(kid().revision, before.revision);
grading.keys[0] = '教师专用';

pack.sha256 = jsonDigest(pack.content);
const raw = Buffer.from(JSON.stringify(pack));
const { baseSha256, questions } = splitGuideUnit(pack);
const unit = { id: 'week', title: '周', ...ref(raw), parts: { v: 1, revision: pack.content.revision, baseSha256,
  questions: questions.map(({ page, zone, data }) => ({ page, zone, ...ref(data) })) } } as const;
const scripts = toolIds(pack).map(id => ({ id, api: 2 as const, ...ref(body(id)) }));
const index = toolIndex(unit.id, pack, scripts)!;
assert.ok(!index.includes('教师专用'));
const rows = JSON.parse(index.toString()).bindings;
assert.deepEqual(rows.filter((r: { slot: string }) => r.slot === 'judge' || r.slot === 'answer')
  .map((r: { slot: string; start: number; hit: string | null }) => [r.slot, r.start, r.hit]),
  [['answer', 0, null], ['answer', 1, null], ['judge', 0, null]]);
const changed = scripts.map(s => s.id === id ? { ...s, bytes: s.bytes + 1 } : s);
assert.throws(() => toolIndex(unit.id, pack, changed), /判据与脚本清单不符/);
const tools = { scripts, indexes: [{ unit: unit.id, ...ref(index) }] };
const release: GuideRelease = { v: 2, title: '合成', source, extractor: pack.content.extractor, revision: pack.content.revision,
  commit: 'f'.repeat(40), delivery: 'batch', units: [unit], minCotutor: '0.6.35', tools };
const dir = await mkdtemp(join(tmpdir(), 'cotutor-independent-'));
try {
  await writeFile(join(dir, unit.sha256 + '.zones.json'), raw);
  const receive = async ({ sha256 }: { sha256: string }) => body(scripts.find(s => s.sha256 === sha256)!.id);
  const alias = scripts.map(s => s.id === paper.rows[0].sheet.id ? { ...s, ...ref(body(id)) } : s);
  await assert.rejects(prepareGuideTools(dir, pack, { ...release, tools: { ...tools, scripts: alias } }, receive), /公开脚本/);
  await prepareGuideTools(dir, pack, release, receive);
  const judge = (start = 0) => loadSheetJudges(dir, release, page, zone, [start]);
  assert.equal((await judge()).get(0), body(id).toString());
  await assert.rejects(judge(1), /不符/);
  for (const mode of ['guide', 'paper', 'answer'] as const)
    assert.equal(await loadTeachingTool(dir, release, { page, zone, start: 0, slot: 'judge', mode }), undefined);
  grading.keys[0] = '改过答案';
  await assert.rejects(judge(), /不符/);
} finally {
  await rm(dir, { recursive: true, force: true });
}
