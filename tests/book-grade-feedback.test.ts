/**
 * 数学交卷的讲评只在本次批改后可见。仓内样稿重编一次，再用合成笔迹检查改稿不影响勋章。
 * 取音只走临时家庭与假百炼，不能让孩子按题号猜到讲评或拿自己的文字去配音。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { testSheet } from './_book-answer-sheet.ts';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { gridFeedback, gridVoice } from '../src/app/http/grid-voice.ts';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { gradeComment, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares } from './_book-judge.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { bookPlan } from '../src/schema/book-activity.ts';
import { SQUARES_SOURCE, pageZones, paperPrompt } from '../src/schema/book-squares.ts';
import { SQUARES_ZONE } from './_book-page76.ts';
import { TutorSchema, zonesReviewPage, type PackedZone, type Workspace, type Zone } from '../src/schema/index.ts';
import { startFakeTts } from './_fake-tts.ts';
import { keysHome } from './_keys.ts';

const file = new URL('./fixtures/math-2a-follow.zones.json', import.meta.url);
const pack = parseZonePack(await readFile(file, 'utf8'));
const unpack = ({ label: _label, say: _say, children, ...z }: PackedZone): Zone =>
  ({ ...z, label: z.id, children: children?.map(unpack) });
let checked = 0;
for (const { page, zones } of pack.content.pages.filter(p => !p.fallback)) {
  for (const id of pageZones(page)) {
    const rule = squareRule({ page, zones: zones.map(unpack) }, id);
    assert.ok(rule?.feedback, id);
    assert.equal(gradeComment(rule, { verdict: 'correct', medal: true }), rule.feedback.complete);
    assert.equal(gradeComment(rule, { verdict: 'retry', medal: false }), rule.feedback.retry);
    assert.equal('feedback' in bookPlan(id)!, false);
    checked++;
  }
}
assert.equal(checked, 34);

const p = pack.content.pages.find(p => p.page === 81)!;
const { explanation, teacher, ...bare } = p.zones[0].children!.find(q => q.id === SQUARES_ZONE)!;
const content = { ...pack.content, pages: [{ ...p, zones: [bare] }], lessons: [] };
const base = JSON.stringify({ v: 4, sha256: jsonDigest(content), content });
const { guidance, ...notes } = teacher!;
const script = structuredClone(explanation!);
const entries = script.follow!.entries.map(({ kind, hit, stage }) => ({ kind, hit, ...stage }));
for (const entry of script.follow!.entries) delete entry.stage;
const anchor = guideAnchor(p, bare);
const source = { page: p.page, zone: bare.id, anchor, explanation: script, ...notes };
const stage = JSON.stringify({ v: 1, source: content.source.sha256, questions: [{ zone: bare.id, anchor, guidance, entries }] });
const compile = (change: object) => {
  const built = compileGuideUnit(base, [{ name: '方格.json', text: JSON.stringify({ ...source, ...change }) }], [], stage);
  return { page: p.page, zones: built.content.pages[0].zones.map(unpack) };
};
const feedback = { complete: '挪过的方格一个也没少！', retry: '试试按行数一数。' };
const sheet = compile({ feedback }), rule = squareRule(sheet, bare.id)!;
const legacy = compile({ feedback: undefined }), old = squareRule(legacy, bare.id)!;
assert.deepEqual(rule.feedback, feedback);
assert.deepEqual(kidBookLines('样书', [], [sheet]), kidBookLines('样书', [], [legacy]));
assert.notDeepEqual(zonesReviewPage(sheet), zonesReviewPage(legacy));
assert.deepEqual(zonesReviewPage(sheet).zones[0].teacher?.feedback, feedback);
assert.deepEqual(zonesReviewPage(sheet).zones[0].teacher?.activity, teacher!.activity);
assert.throws(() => compile({ feedback, activity: undefined, paper: undefined, grading: undefined }), /讲评缺少互动题/);
for (const retry of ['', '一\n二', '一'.repeat(61)]) assert.throws(() => compile({ feedback: { ...feedback, retry } }), /方格/);
assert.throws(() => compile({ feedback: { ...feedback, answer: '25' } }), /方格/);
assert.equal(gradeComment(rule, { medal: true }), undefined);
assert.equal(gradeComment(rule, { medal: true, verdict: 'pending' }), undefined);
assert.match(gradeComment(old, { medal: true, verdict: 'correct' })!, /完成/);
assert.match(gradeComment(rule, { medal: false, verdict: 'unclear' })!, /写清楚/);
assert.match(gradeComment(rule, { medal: false, verdict: 'unit' })!, /单位/);
assert.match(gradeComment(rule, { medal: false, verdict: 'calculation' })!, /等号/);
assert.match(gradeComment(rule, { medal: false, verdict: 'answer' })!, /答句/);
assert.equal(gradeComment(rule, { medal: false, verdict: 'unavailable', reason: 'HTTP 503' }), paperPrompt.unavailable);
assert.equal(gradeComment(rule, { medal: false, verdict: 'pending', reason: '笔迹已更新' }), undefined);
const judged = { ...rule, feedback: { complete: '全对了！', retry: '这里需要订正。' } };
assert.equal(gradeComment(judged, { medal: true, verdict: 'correct' }), paperPrompt.complete);
assert.equal(gradeComment(judged, { medal: false, verdict: 'retry' }), paperPrompt.retry);
for (const verdict of ['unclear', 'unit', 'equation', 'calculation', 'answer', 'retry', 'correct'] as const) {
  const message = gradeComment(rule, { medal: false, verdict, reason: '这里需要订正。' });
  assert.ok(message);
  assert.doesNotMatch(message, /订正|不一致|错了|对了|没看清|批改/);
}

const home = keysHome({ payg: 'sk-test', workspaceId: 'test' });
process.env.HOME = home;
const fake = await startFakeTts();
process.env.COTUTOR_TTS_ENDPOINT = fake.url;
try {
  const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '数学.pdf#81', src: '数学.pdf', title: '方格', layout: 'math', pages: [81],
    cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
  } } }));
  assert.ok(page?.kind === 'book');
  const items = [...rule.answers.keys()].map(cell => ({ cell, strokes: [[[10, 10], [50, 80]]] as [number, number][][] }));
  await updateSheet(home, SQUARES_SOURCE, 81, s => {
    for (const item of items) s.cells[item.cell] = item.strokes;
    return true;
  });
  const part = await gradeSquares(home, page, '模拟', async () => ({ ok: true, text: '32', ms: 1 }), items[0], old, undefined, undefined, testSheet(old, [items[0]]));
  assert.equal(gradeComment(rule, part, items.slice(0, 1)), '还差两处。');
  const full = await gradeSquares(home, page, '模拟', async () => ({ ok: true, text: '32\n25', ms: 1 }), items.slice(1), rule, undefined, undefined, testSheet(rule, items.slice(1)));
  assert.equal(gradeComment(rule, full), feedback.complete, '之前通过的答案继续计入整题');
  const restored = await gradeSquares(home, page, '', async () => { throw Error('不应认图'); }, undefined, rule);
  assert.equal(restored.medal, true);
  assert.equal(gradeComment(rule, restored), undefined);

  const voice = 'qwen-audio-3.0-tts-plus-longyingsongliu';
  const tutor = TutorSchema.parse({ display: '数学老师', subject: '数学', voice });
  const tutors: Workspace['config']['tutors'] = {
    math: tutor, other: tutor, silent: TutorSchema.parse({ display: '无配音', subject: '数学' }),
  };
  const ws = { root: home, config: { tutors }, dirs: { tts: join(home, '配音') } } as Workspace;
  const result = gridFeedback(ws, 'math', gradeComment(rule, full)!);
  assert.equal(result.text, feedback.complete);
  assert.ok(result.voice);
  assert.deepEqual(gridFeedback(ws, 'silent', result.text), { text: result.text });
  const query = new URLSearchParams({ tutor: 'math', feedback: result.voice });
  const get = (params = query, family = ws) => gridVoice(family, params);
  assert.equal((await get(query, { ...ws, root: '另一家庭' })).status, 404);
  for (const [key, value] of [['tutor', 'other'], ['feedback', bare.id], ['feedback', feedback.complete], ['text', '另配一句']]) {
    const rejected = new URLSearchParams(query);
    rejected.set(key, value);
    assert.equal((await get(rejected)).status, 404);
  }
  assert.equal(fake.requests.length, 0);
  const first = await get();
  assert.equal(first.status, 200);
  assert.equal(first.cacheControl, 'no-store');
  assert.deepEqual(await get(), first);
  assert.equal(fake.requests.length, 1);
  assert.equal(fake.requests[0].text, result.text);
  assert.equal(fake.requests[0].voice, voice);
  tutor.enabled = false;
  assert.equal((await get()).status, 404);
  tutor.enabled = true;
  const now = Date.now;
  try {
    Date.now = () => now() + 121000;
    assert.equal((await get()).status, 404);
  } finally { Date.now = now; }
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
