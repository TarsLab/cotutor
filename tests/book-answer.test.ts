/** 合成混排卷，模拟两节课共用同一张原页。用不同于教材的程序名和目标角，核对宿主没有特判题号。 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { AnswerSchema, AnswerCheckSchema, ANSWER_MIN_VERSION, ROTATED_RAY_MIN_VERSION, packAnswerMinimum, type AnswerEdit } from '../src/schema/book-answer.ts';
import { rayInk } from '../src/schema/legacy-math/protractor.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares, lessonGrades } from '../src/runtime/journal/book-grid-grade.ts';
import { readSheet, resumeAnswerInk, syncBookInk, updateSheet } from '../src/runtime/journal/book-ink.ts';
import { VersionedGradeSchema, type BookInk, type Lesson, type ZonePage } from '../src/schema/index.ts';
import { testSheet } from './_book-answer-sheet.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const [a, b] = ['7.东', '7.西'];
const slot = { codec: 'ray@1', name: 'edge', start: 0, label: '另一边' };
const view = { kind: 'ray', bind: ['edge'], clockwise: false };
const answer = { version: 1, slots: [slot], views: [view] };
const ray = (direction: number) => ({ version: 1, rules: [{ op: 'rayDirection', bind: ['edge'], direction }] });
for (const invalid of [
  { version: 2 }, { slots: [] }, { slots: [slot, slot] }, { views: [view, view] }, { solution: 45 },
  { views: [{ ...view, kind: 'link' }] }, { views: [{ ...view, bind: ['other'] }] },
  { views: [{ ...view, clockwise: true }] }, { slots: [{ ...slot, codec: 'ray@3' }] },
  { slots: [{ ...slot, start: 90 }] }, { slots: [{ ...slot, direction: 45 }] },
]) assert.ok(!AnswerSchema.safeParse({ ...answer, ...invalid }).success);
for (const n of [-1, 1.1, 360, Infinity]) assert.ok(!AnswerCheckSchema.safeParse(ray(n)).success);
assert.ok(!AnswerCheckSchema.safeParse({ ...ray(45), rules: [{ ...ray(45).rules[0], op: 'eval' }] }).success);

function sample(first = 45) {
  const q = structuredClone(source), s = structuredClone(stage);
  const checks = [null, ray(first), ray(135)];
  Object.assign(q.activity, { answerChecks: checks, fields: [[], [0], [1]], groups: [['东'], ['西']] });
  Reflect.deleteProperty(q.activity, 'keys');
  for (const [i, start] of [[1, 0], [2, 180]]) {
    const tool = { kind: 'instrument', ref: { id: 'demo-arc', slot: 'main', api: 2, modes: ['guide'], stateVersion: 1, params: { start } } };
    const part = q.activity.parts[i], row = s.questions[0].entries[i];
    Object.assign(part, { tool, blanks: [{ kind: 'ray', label: slot.label, start }],
      answer: { ...answer, slots: [{ ...slot, start }], views: [{ ...view, clockwise: !!start }] } });
    Object.assign(row.picture, { tool });
    row.beats[2].revealed = [i === 1 ? a : b];
  }
  return { q, s, checks };
}
function reject(change: (data: ReturnType<typeof sample>) => void) {
  const data = sample();
  change(data);
  assert.throws(() => compile(data.q, data.s));
}
reject(({ q }) => { q.activity.keys = [['45'], ['135']]; });
reject(({ checks }) => { checks.pop(); });
reject(({ q }) => { Object.assign(q.activity.parts[1].tool.ref!.params, { answerChecks: ['45'] }); });
reject(({ checks }) => { checks[0] = ray(90); });
reject(({ checks }) => { checks[1] = ray(0); });
reject(({ checks }) => { checks[1] = ray(181); });
reject(({ checks }) => { checks[1]!.rules[0].bind = ['missing']; });
reject(({ q }) => { Object.assign(q.activity.parts[1].blanks[0], { start: 180 }); });
reject(({ q }) => { q.activity.parts[1].tool.ref!.modes.push('paper'); });
reject(({ q }) => { Reflect.deleteProperty(q.activity.parts[1], 'answer'); });

// 前面插入普通两格，教师表只消费旧格的两列，后面的新格仍按自己的名称绑定。
{
  const { q, s, checks } = sample();
  q.activity.parts[1] = structuredClone(source.activity.parts[1]);
  s.questions[0].entries[1] = structuredClone(stage.questions[0].entries[1]);
  q.activity.groups = [['选项', '边数'], ['西']];
  q.activity.fields = [[], [0, 1], [2]];
  q.activity.keys = structuredClone(source.activity.keys);
  checks[1] = null;
  const mixed = compile(q, s);
  assert.equal(checkGuideRelease(mixed), ANSWER_MIN_VERSION);
  const sheets = mixed.content.pages as ZonePage[];
  withBookActivities(practiceSummary(sheets, sha256).activities, () => {
    const answers = squareRule(sheets[0], zone)!.answers;
    assert.deepEqual([...answers], [['7.选项', '["乙"]'], ['7.边数', '["4"]'], [b, '["顺时针45°"]']]);
  }, sha256);
  q.activity.keys.push(['135']);
  assert.throws(() => compile(q, s));
}

const { q, s } = sample();
const pack = compile(q, s);
assert.equal(checkGuideRelease(pack), ANSWER_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.17'), /低估/);
// 两问共用起边，换读数方向后只有起边和反向延长线同时在两把尺上。
function tilted(start: number, left: number, right: number) {
  const data = sample();
  for (const i of [1, 2]) {
    const part = data.q.activity.parts[i];
    Object.assign(part.blanks[0], { start });
    Object.assign(part, { answer: { ...answer, slots: [{ ...slot, start, codec: 'ray@2' }],
      views: [{ ...view, clockwise: i === 2 }] } });
    data.checks[i] = ray(i === 1 ? left : right);
  }
  return compile(data.q, data.s);
}
const oblique = tilted(50, 100, 0);
assert.equal(checkGuideRelease(oblique), ROTATED_RAY_MIN_VERSION);
assert.throws(() => checkGuideRelease(oblique, ANSWER_MIN_VERSION), /低估/);
for (const both of [[pack, oblique], [oblique, pack]]) assert.equal(packAnswerMinimum(both), ROTATED_RAY_MIN_VERSION);
for (const start of [-1, 360, 50.5]) assert.throws(() => tilted(start, 100, 0));
for (const [left, right] of [[50, 0], [100, 50], [49, 0], [100, 51], [231, 0], [100, 229]])
  assert.throws(() => tilted(50, left, right));
assert.equal(checkGuideRelease(tilted(50, 230, 230)), ROTATED_RAY_MIN_VERSION);
assert.equal(checkGuideRelease(tilted(359, 0, 358)), ROTATED_RAY_MIN_VERSION);
const rotatedPages = oblique.content.pages as ZonePage[];
const rotated = practiceSummary(rotatedPages, sha256);
assert.deepEqual(practiceSummary(tilted(50, 195, 359).content.pages as ZonePage[], sha256), rotated);
assert.doesNotMatch(JSON.stringify(rotated), /"keys"|"answerChecks"|"direction"|"teacher"/);

const pages = pack.content.pages as ZonePage[];
const summary = practiceSummary(pages, sha256);
assert.doesNotMatch(JSON.stringify(summary), /"keys"|"answerChecks"|"rules"|"direction"|"teacher"|"demo"|"speech"/);
const other = sample(46);
const changed = compile(other.q, other.s).content.pages as ZonePage[];
assert.deepEqual(practiceSummary(changed, sha256), summary);
const root = await mkdtemp(join(tmpdir(), 'cotutor-answer-'));
try {
  await withBookActivities(summary.activities, async () => {
    const rule = squareRule(pages[0], zone)!;
    const repaint = sample();
    for (const i of [1, 2]) repaint.q.activity.parts[i].tool.ref!.id = 'another-arc';
    const repainted = compile(repaint.q, repaint.s).content.pages as ZonePage[];
    withBookActivities(practiceSummary(repainted, sha256).activities, () => {
      assert.equal(squareRule(repainted[0], zone)!.edition, rule.edition);
    }, sha256);
    assert.deepEqual([...rule.answers.values()], ['["逆时针45°"]', '["顺时针45°"]']);
    assert.notDeepEqual(squareRule(changed[0], zone)!.answers, rule.answers);
    const start = lessonInit();
    const open = () => syncBookInk(root, start, lessonStep(start, { t: 'act', act: { k: '翻', page: {
      kind: 'book', id: '数学.pdf#7', src: '数学.pdf', title: '图形', layout: 'math', pages: [7],
      cut: 0, pick: false, notebook: { source: sha256, tops: [0] },
    } } }));
    const bases = (l: Lesson) => lessonPage(l)!.kid.answerBases!;
    let serial = 0;
    const edit = (l: Lesson, id: string): AnswerEdit => ({
      ...bases(l)[id], version: 1, nonce: String(++serial).padStart(32, '0'),
    });
    const write = (l: Lesson, id: string, strokes: BookInk['ink'], e = edit(l, id)) =>
      syncBookInk(root, l, lessonStep(l, { t: 'cell', id, strokes }), e);
    const grade = async (l: Lesson, ids: string[], versions = bases(l), gradingRule = rule) => {
      const page = lessonPage(l)!;
      assert.ok(page.kind === 'book');
      const items = ids.map(cell => ({ cell, strokes: page.kid.cells![cell] }));
      const subset = Object.fromEntries(ids.map(id => [id, versions[id]]));
      const body = { version: 1, bases: subset, grade: { submissions: items } };
      assert.ok(VersionedGradeSchema.safeParse(body).success);
      assert.ok(!VersionedGradeSchema.safeParse({ ...body, verdict: 'correct' }).success);
      return gradeSquares(root, page, '本地', async () => { throw Error('结构化作图不能走识图'); },
        items, { ...gradingRule, submissionBases: subset }, undefined, undefined, testSheet(gradingRule, items));
    };
    const before = await open(), second = await open();
    const dot = rayInk(45, false), east = rayInk(45, true), west = rayInk(135, true);
    const first = edit(before, a);
    for (const bad of [rayInk(181, true), rayInk(0.5, true), [[[12, 52]]], [...east, ...east]] as BookInk['ink'][])
      await assert.rejects(write(before, a, bad));
    await assert.rejects(syncBookInk(root, before, lessonStep(before, { t: 'cell', id: a, strokes: east })));
    await assert.rejects(write(before, a, dot, edit(second, b)));
    const marked = await write(before, a, dot, first);
    assert.deepEqual(bases(await write(before, a, dot, first)), bases(marked));
    await assert.rejects(write(before, a, east, first));
    await assert.rejects(write(second, a, west));
    await assert.rejects(write(second, a, west, { ...edit(second, a), revision: 1, parent: 'a'.repeat(32) }));
    assert.equal((await grade(marked, [a])).medal, false);
    assert.deepEqual((await open()).pages[0].kid.cells?.[a], dot);
    const resumed = await resumeAnswerInk(root, before);
    assert.deepEqual(bases(resumed), bases(marked));
    assert.deepEqual(lessonPage(resumed)!.kid.cells?.[a], dot);
    assert.equal(lessonPage(before)!.kid.cells?.[a], undefined);
    await write(second, b, east);
    await write(marked, a, east);
    const wrong = await grade(await open(), [a, b]);
    assert.deepEqual(wrong.passed, [a]);
    assert.equal(wrong.medal, false);
    const correct = await write(await open(), b, west);
    assert.equal((await grade(correct, [a, b])).medal, true);
    assert.deepEqual((await lessonGrades(root, changed))[zone].passed, [b]);
    const clear = await write(correct, a, []);
    assert.deepEqual((await lessonGrades(root, pages))[zone].passed, [b]);
    const again = await write(clear, a, east);
    assert.equal((await grade(again, [a], bases(correct))).verdict, 'pending');
    assert.equal((await grade(again, [a])).medal, true);
    assert.equal((await readSheet(root, sha256, 7)).answerEdits![a].revision, 4);
    // 旧控件使用相同格号，旧的交卷格式不应被新版原笔的版本号卡住。
    const oldPlans = structuredClone(summary.activities);
    const legacyPlan = oldPlans[zone];
    assert.ok(legacyPlan.layout === 'mathLesson');
    for (const part of legacyPlan.parts) delete part.answer;
    await withBookActivities(oldPlans, async () => {
      const oldPage = lessonPage(again)!;
      assert.ok(oldPage.kind === 'book');
      const items = [{ cell: a, strokes: east }, { cell: b, strokes: west }];
      const oldRule = { ...rule, edition: '旧版' };
      const stale = await gradeSquares(root, oldPage, '本地', async () => { throw Error('无需识图'); },
        items, { ...oldRule, submissionGeneration: '过期' }, undefined, undefined, testSheet(oldRule, items));
      assert.equal(stale.verdict, 'pending');
      const result = await gradeSquares(root, oldPage, '本地', async () => { throw Error('无需识图'); },
        items, oldRule, undefined, undefined, testSheet(oldRule, items));
      assert.equal(result.medal, true);
    }, sha256);
    // 迁移前同一原件同一原格的射线无需重画。旧凭据不可替代本版的新核对。
    await updateSheet(root, sha256, 7, sheet => { delete sheet.answerEdits; delete sheet.accepted; return true; });
    const legacy = await open();
    assert.deepEqual(lessonPage(legacy)!.kid.cells, { [a]: east, [b]: west });
    assert.equal((await grade(legacy, [a, b])).medal, true);
    // 旧版水平格的凭据不能套用在斜尺上。跨 0° 的原笔在重开和交卷时都用纸面方向。
    const turned = tilted(50, 195, 359).content.pages as ZonePage[];
    await withBookActivities(rotated.activities, async () => {
      const nextRule = squareRule(turned[0], zone)!;
      assert.deepEqual([...nextRule.answers.values()], ['["逆时针145°"]', '["顺时针51°"]']);
      const paper = await open();
      await assert.rejects(write(paper, a, rayInk(195, true), edit(again, a)));
      for (const [id, outside] of [[a, 49], [b, 51], [a, 231], [b, 229]] as const)
        await assert.rejects(write(paper, id, rayInk(outside, true)));
      const first = await write(paper, a, rayInk(195, true));
      const marked = await write(first, b, rayInk(359, false));
      assert.equal((await grade(marked, [a, b], bases(marked), nextRule)).verdict, 'pending');
      const complete = await write(await open(), b, rayInk(359, true));
      assert.equal((await grade(complete, [a, b], bases(complete), nextRule)).medal, true);
      assert.equal((await lessonGrades(root, turned))[zone].medal, true);
    }, sha256);
  }, sha256);
} finally {
  await rm(root, { recursive: true, force: true });
}
