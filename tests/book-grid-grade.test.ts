/**
 * 人教二上第 76 页只给已经保存且经认图的那一版手写记分。用课页事件写临时原页，
 * 认图用替身逐次放行，复现重复交题和认图期间改笔，整个测试不连真实老师。
 */
import { activities } from './_book-current.ts';
import assert from 'node:assert/strict';
import { testSheet } from './_book-answer-sheet.ts';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { readBookInk, syncBookInk, updateSheet } from '../src/runtime/journal/book-ink.ts';
import { paperEvents } from '../src/runtime/journal/book-paper-location.ts';
import { illustrationInk } from '../src/schema/book-illustration.ts';
import { paperWorkCell, pageGroups, pageParts, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { PIANO_WORK, PIANO_MARKS, SQUARES_MARKS } from './_book-page76.ts';
import { SquareGradeSchema, SquareHelpSchema, type ZonePage } from '../src/schema/index.ts';
import { gradeSquares } from './_book-judge.ts';
import { withSheetPreview } from '../src/runtime/journal/book-sheet-grade.ts';
import { gradeSquares as submitPaper, lessonGrades, rememberSquareHelp, sameSquareGroup, squareHistory, squareRule, type SquareRule, type SquareSubmission } from '../src/runtime/journal/book-grid-grade.ts';
import type { Look } from '../src/scenes/look.ts';
import { check, done } from './_check.ts';

type Pen = [number, number][][];
const root = await mkdtemp(join(tmpdir(), 'cotutor-grid-grade-'));
const cells = ['81.76-格0', '81.76-格1', '81.76-格2'];
const pen: Pen = [
  [[180, 90], [270, 50], [405, 85], [320, 210], [425, 295], [310, 390], [180, 350]],
  [[520, 105], [600, 55], [770, 100], [550, 370], [800, 370]],
];
const changed: Pen = [...pen, [[825, 110], [825, 360]]];
const last: Pen = [
  [[180, 90], [270, 50], [435, 85], [205, 370], [440, 370]],
  [[770, 60], [530, 60], [525, 205], [670, 160], [780, 220], [715, 370], [520, 360]],
];
const calls: Parameters<Look>[0][] = [];
let read: Look = async () => ({ ok: true, text: '32', ms: 1 });
const look: Look = async o => { calls.push(o); return read(o); };
function answer(text: string) {
  read = async () => ({ ok: true, text, ms: 1 });
}
function waitForLook(text: string) {
  let begin!: () => void, release!: () => void;
  const started = new Promise<void>(resolve => { begin = resolve; });
  const wait = new Promise<void>(resolve => { release = resolve; });
  read = async () => { begin(); await wait; return { ok: true, text, ms: 1 }; };
  return { started, release };
}

const file = new URL('./fixtures/math-2a-follow.zones.json', import.meta.url);
const pack = parseZonePack(await readFile(file, 'utf8'));
assert.equal(pack.content.source.sha256, SQUARES_SOURCE);
const questions = pack.content.pages.find(p => p.page === 81)!.zones[0].children!;
const sheet: ZonePage = { page: 81, zones: questions.map(({ id, kind, box, explanation, regions, teacher }) =>
  ({ id, kind, label: id, box, explanation, regions, teacher })) };
const rules = [1, 2, 3, 4, 5].map(i => {
  const rule = squareRule(sheet, '76-1.' + i);
  assert.ok(rule, '第' + i + '题必须有完整的批改规则');
  return rule;
});
assert.deepEqual(rules.map(r => [...r.answers.values()].join(' ')), [
  '14 35 42 40 28 49 24 64 21 42 40 32', '49 35', '32 32 25', '3 6 5 6 7', '28 35 42 49 56 48 40 32 24 16 8',
]);
const [facts, keys, grids, groups, jumps] = rules;
const actions = paperEvents([sheet], activities);
assert.match(actions.get(PIANO_WORK)!, /答题纸/);
assert.match(actions.get(SQUARES_MARKS)!, /方格图/);
assert.ok(paperWorkCell(PIANO_WORK));
for (const id of [PIANO_MARKS, SQUARES_MARKS, illustrationInk(grids.zone).work, ...keys.answers.keys()])
  assert.equal(paperWorkCell(id), false, id);
// 允许另一种卷面另附演算，不把原题的格名、描述或权限一并借出。
const other = '新增演算';
const copy = { ...activities[facts.zone], paper: activities[keys.zone].paper };
withBookActivities({ [other]: copy }, () => {
  assert.ok(paperWorkCell(illustrationInk(other).work));
  assert.equal(paperWorkCell(PIANO_WORK), false);
});

function open(source = 'a', pages = [81]) {
  let lesson = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '数学.pdf#' + pages[0], src: '数学.pdf', title: '第76页', layout: 'math', pages, cut: 0, pick: false,
    notebook: { source: source.length === 1 ? source.repeat(64) : source, tops: pages.map((_, i) => i * 1300) },
  } } });
  // 故意保留进课时的空页，批改必须按原件和物理页读磁盘，不能依赖当前话题里的副本。
  const page = lessonPage(lesson);
  assert.ok(page?.kind === 'book');
  return {
    page,
    async write(i: number | string, strokes: Pen) {
      lesson = await syncBookInk(root, lesson, lessonStep(lesson, { t: 'cell', id: typeof i === 'number' ? cells[i] : i, strokes }));
    },
    ink: () => readBookInk(root, page),
    status: () => gradeSquares(root, page, 'test-vision', look, undefined, grids),
    grade: (rule: SquareRule, items?: SquareSubmission[], work?: Pen) => gradeSquares(root, page, 'test-vision', look, items, rule, work, undefined, items && testSheet(rule, items)),
    submit(i: number, strokes: Pen, capture = true) {
      const item = { cell: cells[i], strokes };
      return gradeSquares(root, page, 'test-vision', look, item, grids, undefined, undefined, capture ? testSheet(grids, [item]) : undefined);
    },
  };
}

async function run() {
  const book = open();
  const empty = { passed: [], medal: false };
  assert.deepEqual(await book.status(), empty);
  assert.equal((await book.submit(0, pen)).verdict, 'pending');
  const dot: Pen = [[[127, 42], [129, 47]]];
  await book.write(0, dot);
  assert.equal((await book.submit(0, dot)).verdict, 'unclear');
  await book.write(0, pen);
  assert.equal((await book.submit(0, pen, false)).verdict, 'unavailable', '缺少交卷图不靠原笔拼出图片');
  assert.equal(calls.length, 0);
  assert.equal((await book.submit(0, [])).verdict, 'pending');
  assert.equal((await book.submit(0, changed)).verdict, 'pending');
  assert.deepEqual(await book.status(), empty);
  assert.equal(calls.length, 0);
  check('没有落盘、空格、误触小点或笔迹不匹配时不送认图，保存不自动记分', true);

  const first = waitForLook('32');
  const both = Promise.all([book.submit(0, pen), book.submit(0, structuredClone(pen))]);
  await first.started;
  assert.deepEqual(await book.status(), empty);
  first.release();
  for (const result of await both) assert.deepEqual(result, { passed: [cells[0]], medal: false, verdict: 'correct', reason: '还差两处。' });
  await book.write(0, structuredClone(pen));
  assert.equal((await book.submit(0, pen)).verdict, 'correct');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, 'test-vision');
  assert.equal(calls[0].image.mime, 'image/jpeg');
  assert.ok(calls[0].image.data.length > 100);
  assert.doesNotMatch(calls[0].prompt, /32|25|格0|数学\.pdf/);
  check('同格同笔迹同时或再次交题只读一张图，认图提示不带题号、文件名和标准答案', true);

  await book.write(2, last);
  answer('32');
  assert.equal((await book.submit(2, last)).verdict, 'retry');
  answer('我猜是25');
  assert.equal((await book.submit(2, last)).verdict, 'unclear');
  read = async () => ({ ok: false, error: '模拟离线', ms: 1 });
  assert.equal((await book.submit(2, last)).verdict, 'unavailable');
  read = async () => { throw new Error('模拟超时'); };
  assert.equal((await book.submit(2, last)).verdict, 'unavailable');
  assert.deepEqual(await book.status(), { passed: [cells[0]], medal: false });
  assert.notDeepEqual(calls[0].image.data, calls[1].image.data);
  check('右图不能按左图判，模型附加说明时不猜数字，认图不可用不判错也不发勋章', true);

  await book.write(1, pen);
  answer('25');
  assert.equal((await book.submit(1, pen)).verdict, 'retry');
  assert.equal((await book.submit(2, last)).verdict, 'correct');
  answer('32');
  assert.deepEqual(await book.submit(1, pen), { passed: cells, medal: true, verdict: 'correct' });
  const count = calls.length;
  assert.deepEqual(await open('a', [80, 81]).status(), { passed: cells, medal: true });
  assert.deepEqual(await book.ink(), {
    ink: [], cells: { [cells[0]]: pen, [cells[1]]: pen, [cells[2]]: last },
  }, '原页只下发笔迹，不带批改凭据');
  const other = open('b');
  await other.write(0, pen);
  assert.deepEqual(await other.status(), empty);
  assert.equal(calls.length, count);
  check('三空分别核对，乱序答对后重进相邻课仍有勋章，同名不同原件不串进度', true);

  await book.write(2, changed);
  const partial = { passed: cells.slice(0, 2), medal: false };
  assert.deepEqual(await book.status(), partial);
  const late = waitForLook('25');
  const waiting = book.submit(2, changed);
  await late.started;
  await book.write(2, pen);
  late.release();
  assert.deepEqual(await waiting, { ...partial, verdict: 'pending' });
  assert.deepEqual(await book.status(), partial);
  await book.write(2, last);
  assert.deepEqual(await book.status(), partial, '改回先前的笔迹也要重新交题');
  await book.write(0, []);
  assert.deepEqual(await book.status(), { passed: [cells[1]], medal: false });
  check('改笔或擦空仅影响该空，等待中又改笔时旧认图结果不能恢复勋章', true);

  const pilot = open(SQUARES_SOURCE);
  answer('32');
  await pilot.write(0, pen);
  await pilot.submit(0, pen);
  await rememberSquareHelp(root, [cells[0], cells[2]], 'shown', grids);
  assert.equal((await squareHistory(root, cells[2], [sheet])).help, 'shown', '整表示范一次记录每个揭晓的空');
  assert.deepEqual(await squareHistory(root, cells[0], [sheet]), { accepted: 'direct', help: 'shown' });
  assert.deepEqual(await squareHistory(root, cells[0], []), {}, '没有这道题的页面，不能按格名取历史');
  await rememberSquareHelp(root, cells[1], 'guided', grids);
  await pilot.write(1, pen);
  await pilot.submit(1, pen);
  assert.deepEqual(await squareHistory(root, cells[1], [sheet]), { accepted: 'guided', help: 'guided' });
  await rememberSquareHelp(root, cells[2], 'shown', grids);
  await rememberSquareHelp(root, cells[2], 'guided', grids);
  assert.deepEqual(await pilot.status(), partial);
  await pilot.write(2, last);
  answer('25');
  assert.equal((await pilot.submit(2, last)).medal, true);
  assert.deepEqual(await squareHistory(root, cells[2], [sheet]), { accepted: 'shown', help: 'shown' });
  assert.deepEqual(Object.keys(await pilot.ink()).sort(), ['cells', 'ink']);
  await pilot.write(2, []);
  assert.deepEqual(await squareHistory(root, cells[2], [sheet]), { help: 'shown' });
  check('三种帮助程度同一枚勋章，重听不改已有记录，擦改只撤回对应凭据', true);

  const firstQuestion = sheet.zones[0];
  for (const bad of [{ ...sheet, page: 76 }, { ...sheet, zones: [firstQuestion, firstQuestion] },
    { ...sheet, zones: [{ ...firstQuestion, teacher: undefined }] },
    { ...sheet, zones: [{ ...firstQuestion, regions: firstQuestion.regions!.slice(1) }] }]) {
    assert.equal(squareRule(bad, facts.zone), undefined);
  }
  for (const bad of [{ text: '十四' }, { at: '76-格10' }, { at: '76-白键' }]) {
    const copy = structuredClone(sheet);
    const write = copy.zones[0].explanation!.methods[0].steps.flatMap(s => s.write ?? [])[0];
    Object.assign(write, bad);
    if ('at' in bad) assert.equal(squareRule(copy, facts.zone), undefined); else assert.deepEqual(squareRule(copy, facts.zone)?.answers, facts.answers);
  }
  check('按原书行列核对整页 33 格。重号和缺格的题不接入，示范不参与推算', true);

  const row = (rule: SquareRule, i: number) => pageGroups(rule.zone)[i].map(id => ({ cell: '81.' + id, strokes: pen }));
  const ids = (items: SquareSubmission[]) => items.map(r => r.cell);
  const top = row(facts, 0), middle = row(facts, 1), bottom = row(facts, 2), [one, two, three, four] = top;
  assert.equal(SquareGradeSchema.safeParse(one).success, true);
  assert.equal(SquareGradeSchema.safeParse({ submissions: row(jumps, 1) }).success, true);
  for (const bad of [{}, { ...one, help: 'direct' }, { ...one, answer: 14 }, { ...one, submissions: [one] },
    { ...one, strokes: [] }, { ...one, strokes: [[[1001, 5]]] }, { submissions: [] }, { submissions: [...top, ...middle, ...bottom] }]) {
    assert.equal(SquareGradeSchema.safeParse(bad).success, false);
  }
  assert.equal(SquareHelpSchema.safeParse({ ...one, help: 'shown' }).success, false);
  const start = calls.length;
  for (const bad of [[one, one], [one, middle[0]], [...top, ...middle], [one, row(keys, 0)[0]], [row(grids, 0)[0]]]) {
    assert.equal(sameSquareGroup(facts, bad), false);
    assert.equal((await pilot.grade(facts, bad)).verdict, 'pending');
  }
  const save = async (items: SquareSubmission[]) => {
    for (const { cell, strokes } of items) await pilot.write(cell, strokes);
  };
  await save([one]);
  assert.equal((await pilot.grade(facts, top)).verdict, 'pending');
  assert.equal(calls.length, start);
  check('跨行、跨题、重复、自报结果、越界笔和还没保存的一组都不认图', true);

  await save([two, three, four]);
  await rememberSquareHelp(root, two.cell, 'guided', facts);
  answer('14\n35\n40');
  assert.deepEqual(await pilot.grade(facts, top), { ...empty, verdict: 'unclear' }, '漏行不能靠猜测对齐');
  answer('14\n35\n?\n41');
  assert.deepEqual(await pilot.grade(facts, [one, two, { ...three, help: 'shown' }, four]),
    { passed: ids([one, two]), medal: false, verdict: 'unclear' });
  assert.equal(calls.length, start + 2);
  assert.doesNotMatch(calls.at(-1)!.prompt, /\b(?:14|35|42|40|76)\b|格9/);
  assert.deepEqual(await squareHistory(root, two.cell, [sheet]), { help: 'guided', accepted: 'guided' });
  assert.deepEqual(await squareHistory(root, three.cell, [sheet]), { help: 'shown' });
  assert.equal((await pilot.grade(facts, [four, three, two, one])).verdict, 'pending');
  answer('41\n40');
  assert.deepEqual(await pilot.grade(facts, top), { passed: ids([one, two, four]), medal: false, verdict: 'retry' });
  answer('42');
  assert.deepEqual(await pilot.grade(facts, top), { passed: ids(top), medal: false, verdict: 'correct' });
  assert.deepEqual(await squareHistory(root, three.cell, [sheet]), { help: 'shown', accepted: 'shown' });
  assert.equal(calls.length, start + 4);
  check('一排一图，识别缺行不猜。只重批未通过的原笔，拒绝乱序交题，逐格记完成和帮助程度', true);

  await save([...middle, ...bottom]);
  const held = waitForLook('28\n49\n24\n64');
  const pending = pilot.grade(facts, middle);
  await held.started;
  const overlap = pilot.grade(facts, [middle[0], middle[2]]);
  answer('21\n42\n40\n32');
  assert.equal((await pilot.grade(facts, bottom)).verdict, 'correct');
  await pilot.write(middle[1].cell, changed);
  held.release();
  assert.equal((await pending).verdict, 'pending');
  assert.equal((await overlap).verdict, 'correct');
  assert.equal(calls.length, start + 6);
  const all = [...facts.answers.keys()];
  assert.deepEqual(await pilot.grade(facts), { passed: all.filter(c => c !== middle[1].cell), medal: false });
  answer('49');
  assert.equal((await pilot.grade(facts, [{ ...middle[1], strokes: changed }])).medal, true);
  assert.deepEqual(await open(SQUARES_SOURCE, [80, 81]).grade(facts), { passed: all, medal: true });
  assert.deepEqual(await pilot.grade(keys), empty);
  check('同题不同排可并行，交叠重试合用认图。中途改笔只拦下改动的格，一题通过不替另一题发奖', true);

  assert.deepEqual(await pilot.grade(grids), partial);
  await updateSheet(root, SQUARES_SOURCE, 81, stored => {
    stored.accepted![cells[0]] = createHash('sha256').update(JSON.stringify(pen)).digest('hex');
    return true;
  });
  assert.deepEqual(await pilot.grade(grids), { passed: [cells[1]], medal: false }, '没有题面版本的旧凭据不能给新版发奖');
  assert.deepEqual(await pilot.grade({ ...grids, edition: undefined }), empty, '即使规则未标版本，笔迹摘要也不是批改凭据');
  answer('32');
  assert.equal((await pilot.submit(0, pen)).verdict, 'correct');
  assert.deepEqual(await pilot.grade(grids), partial);
  const restored = await lessonGrades(root, [sheet]);
  assert.deepEqual(Object.keys(restored).sort(), rules.map(r => r.zone).sort());
  for (const rule of rules) assert.deepEqual(restored[rule.zone], await pilot.grade(rule));
  check('整课恢复和单题回读一致，正确、未答和三图重交的凭据各自保留', true);
  await pilot.write(2, last);
  answer('25');
  assert.equal((await pilot.grade(grids, [{ cell: cells[2], strokes: last }])).medal, true);
  const changedSheet = structuredClone(sheet);
  changedSheet.zones[0].explanation!.methods[0].steps.flatMap(s => s.write ?? [])[0].text = '15';
  assert.deepEqual(squareRule(changedSheet, facts.zone)?.answers, facts.answers);
  const hints = changedSheet.zones[0].teacher!.grading!.hints;
  hints.cells[0].note = '换个说法问孩子。';
  hints.events = { answer: '补写了算式' };
  assert.equal(squareRule(changedSheet, facts.zone)?.edition, facts.edition);
  const before = hints.cells[0].read;
  hints.cells[0].read = '按另一种格型转写';
  assert.notEqual(squareRule(changedSheet, facts.zone)?.edition, facts.edition);
  hints.cells[0].read = before;
  changedSheet.zones[0].teacher!.grading!.keys[0] = '15';
  const revised = squareRule(changedSheet, facts.zone)!;
  assert.deepEqual(await pilot.grade(revised), { passed: [], medal: false });
  assert.equal((await squareHistory(root, one.cell, [changedSheet])).accepted, undefined);
  check('独立答卷换判据后撤回旧版凭据，原笔保留', true);

  // 同一张卷、同一列答案和同一份笔迹，单换脚本也须重新批改，讲评随新脚本走。
  const copy = structuredClone(sheet), binding = copy.zones.find(z => z.id === grids.zone)!.teacher!.grading!;
  const script = 'input => input.action === "feedback" ? "看看图上的分组。" : ({ requests: [], results: [{ verdict: "retry" }] })';
  binding.bytes = Buffer.byteLength(script);
  binding.sha256 = createHash('sha256').update(script).digest('hex');
  const replace = squareRule(copy, grids.zone)!;
  assert.deepEqual(replace.answers, grids.answers);
  assert.deepEqual(await pilot.grade(replace), empty);
  const submitted = [{ cell: cells[0], strokes: pen }];
  const after = await withSheetPreview(root, () => script, () =>
    submitPaper(root, pilot.page, 'test-vision', look, submitted, replace, undefined, undefined, testSheet(replace, submitted)));
  assert.deepEqual(after, { ...empty, verdict: 'retry', reason: '看看图上的分组。' });
  assert.deepEqual(await pilot.status(), { passed: cells, medal: true });
  check('只换批改脚本即可重新核对原笔并改变讲评，换回原题仍能读到原凭据', true);

  const gridPaper = open('d');
  const batch = row(grids, 0);
  batch[2].strokes = last;
  assert.deepEqual(ids(batch), cells);
  assert.deepEqual(pageParts(grids.zone).map(part => part.cells), cells.map(id => [id]));
  assert.ok(SquareGradeSchema.safeParse({ submissions: batch }).success);
  assert.equal(sameSquareGroup(grids, [batch[2], batch[0]]), true);
  assert.equal(sameSquareGroup(grids, [batch[0], batch[0]]), false);
  assert.equal(sameSquareGroup(grids, [{ cell: SQUARES_MARKS, strokes: pen }]), false);
  for (const { cell, strokes } of batch) await gridPaper.write(cell, strokes);
  const beforeGrid = calls.length;
  answer('32\n30\n25');
  assert.deepEqual(await gridPaper.grade(grids, batch), { passed: [cells[0], cells[2]], verdict: 'retry', medal: false });
  assert.equal(calls.length, beforeGrid + 1);
  await gridPaper.write(SQUARES_MARKS, changed);
  await gridPaper.write(1, changed);
  answer('32');
  assert.deepEqual(await gridPaper.grade(grids, [{ cell: cells[1], strokes: changed }]), { passed: cells, verdict: 'correct', medal: true });
  assert.deepEqual((await open('d', [80, 81]).ink()).cells[SQUARES_MARKS], changed);
  await gridPaper.write(SQUARES_MARKS, []);
  await gridPaper.write(SQUARES_MARKS, changed);
  assert.equal(sameSquareGroup(grids, [{ cell: SQUARES_MARKS, strokes: changed }]), false);
  assert.deepEqual((await open('d', [80, 81]).ink()).cells[SQUARES_MARKS], changed);
  assert.deepEqual(await gridPaper.status(), { passed: cells, medal: true });
  assert.equal(calls.length, beforeGrid + 2);
  check('三图可一起交，一次认图按空留凭据，圈画随题保存，单改圈画不影响批改和勋章', true);

  const piano = row(keys, 0), work: Pen = [[[32, 48], [110, 48], [50, 125]], [[300, 187], [370, 235]]];
  const extra: Pen = [...work, [[30, 160], [110, 200]]];
  const beforePaper = calls.length;
  assert.ok(SquareGradeSchema.safeParse({ submissions: piano, work }).success);
  const edges = [[[-116, 52], [1084, 710]]];
  assert.ok(SquareGradeSchema.safeParse({ submissions: piano, work: edges }).success);
  assert.equal(SquareGradeSchema.safeParse({ ...piano[0], strokes: edges }).success, false);
  for (const invalid of [[], [[[10001, 52]]], [[[-10001, 52]]], [[[35, 10001]]], [[[40, -1]]]]) {
    assert.equal(SquareGradeSchema.safeParse({ submissions: piano, work: invalid }).success, false);
  }
  await save(piano);
  assert.equal((await pilot.grade(keys, piano, work)).verdict, 'pending');
  await pilot.write(PIANO_WORK, work);
  assert.equal((await pilot.grade(keys, piano)).verdict, 'pending');
  assert.equal((await pilot.grade(facts, top, work)).verdict, 'pending');
  assert.equal((await pilot.grade(keys, piano.slice(0, 1), work)).verdict, 'pending');
  assert.equal(calls.length, beforePaper);
  const transcript = JSON.stringify({ work: ['7×7=49（个）', '5×7=35（个）'], answers: ['49', '35'] });
  answer(transcript.replace('49（个）', '49'));
  assert.deepEqual(await pilot.grade(keys, piano, work), { ...empty, verdict: 'unit' });
  const reading = waitForLook(transcript);
  const firstPaper = pilot.grade(keys, piano, work);
  await reading.started;
  await pilot.write(PIANO_WORK, extra);
  reading.release();
  assert.deepEqual(await firstPaper, { ...empty, verdict: 'pending' });
  await rememberSquareHelp(root, piano[0].cell, 'shown', keys);
  const success = { passed: ids(piano), verdict: 'correct', medal: true };
  assert.equal((await pilot.grade(keys, [...piano].reverse(), extra)).verdict, 'pending');
  for (const result of await Promise.all([pilot.grade(keys, piano, extra), pilot.grade(keys, piano, extra)])) {
    assert.deepEqual(result, success);
  }
  await pilot.write(PIANO_MARKS, work);
  assert.deepEqual(await pilot.grade(keys, piano, extra), success);
  assert.deepEqual(await squareHistory(root, piano[0].cell, [sheet]), { help: 'shown', accepted: 'shown' });
  assert.equal(calls.length, beforePaper + 3);
  await pilot.write(piano[1].cell, changed);
  assert.deepEqual(await pilot.grade(keys), empty);
  await pilot.write(piano[1].cell, pen);
  assert.deepEqual(await pilot.grade(keys), empty);
  assert.deepEqual(await pilot.grade(keys, piano, extra), success);
  await pilot.write(PIANO_WORK, []);
  assert.deepEqual(await pilot.grade(keys), empty);
  await pilot.write(PIANO_WORK, work);
  assert.deepEqual(await pilot.grade(keys, piano, work), success);
  check('琴键整卷须匹配已保存的算式和两空，重交不重复认图，改笔撤回整卷凭据，圈画不影响', true);

  const final = calls.length;
  for (const rule of [groups, jumps]) {
    const rows = pageGroups(rule.zone);
    for (let i = 0; i < rows.length; i++) {
      const items = row(rule, i);
      await save(items);
      answer(items.map(r => rule.answers.get(r.cell)).join('\n'));
      const result = await pilot.grade(rule, items);
      assert.equal(result.verdict, 'correct');
      assert.equal(result.medal, i === rows.length - 1);
    }
  }
  assert.equal(calls.length, final + 5);
  for (const rule of rules) assert.deepEqual(await pilot.grade(rule), { passed: [...rule.answers.keys()], medal: true });
  await pilot.write(row(jumps, 1)[3].cell, []);
  for (const rule of rules) assert.equal((await pilot.grade(rule)).medal, rule !== jumps);
  assert.equal(Object.keys((await pilot.ink()).cells).length, 34);
  check('琴键分白黑、算式按栏、数列按行，整页五枚勋章独立，擦掉一格只撤回所在题的勋章', true);
}
try {
  await withBookActivities(activities, run);
} finally {
  await rm(root, { recursive: true, force: true });
}
done();
