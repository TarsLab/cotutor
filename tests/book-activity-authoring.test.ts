/** 用同一份程序加载两版新题，核对家庭批改、旧页回看和并发提问各自使用打开时的题稿。 */
import assert from 'node:assert/strict';
import { testSheet } from './_book-answer-sheet.ts';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonActivities, withBookActivities, withWritingActivities } from '../src/memory/textbook-activities.ts';
import { toolIndex, toolScripts } from '../src/memory/textbook-guide-tools.ts';
import { checkIndependentPaper, IndependentPaperSchema, type IndependentRow } from '../src/schema/book-independent.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { LessonStageSchema } from '../src/schema/book-stage.ts';
import { INDEPENDENT_MIN_VERSION } from '../src/schema/book-answer.ts';
import { pageCues } from '../src/schema/book-voice-cues.ts';
import { addStage } from './_book-layout.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { practiceSummary } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares, sampleGrading } from './_book-judge.ts';
import { squareRule, lessonGrades, rememberSquareHelp, squareHistory } from '../src/runtime/journal/book-grid-grade.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { activityIndex, checkedActivityIndex, interactiveMath } from '../src/memory/textbook-activity-index.ts';
import { compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { readSheet, updateSheet } from '../src/runtime/journal/book-ink.ts';
import { bookPlan } from '../src/schema/book-activity.ts';
import { pageParts, pageZones, SQUARES_SOURCE, MATH_2B_SOURCE } from '../src/schema/book-squares.ts';
import { SQUARES_ZONE } from './_book-page76.ts';
import { bookGuideAreas } from '../src/chalk/kit/book-guide.ts';
import { practicePage } from '../src/ui/stage/book-practice-questions.ts';
import { exerciseRegions } from '../src/schema/book-regions.ts';
import { zonePageProblems, zonesKidPage, BookPracticePositionSchema, type PackedPage, type ZonePage } from '../src/schema/index.ts';

const id = '76-1.6', method = '看符号', cell = '76-口算', hit = '38+7';
const sheet: PackedPage = {
  page: 81, printed: 76, kind: '正文', name: '76', base: 'b'.repeat(64),
  zones: [{ id, kind: 'problem', label: '算一算', box: [100, 200, 600, 400],
    regions: [{ id: cell, kind: 'write', label: '得数', box: [450, 260, 550, 340], cell: 'blank' }] }],
};
const content = { source: { sha256: SQUARES_SOURCE, bytes: 100, pages: 107 }, extractor: 1, revision: 61,
  layout: 'math', toc: [], lessons: [], pages: [sheet] };
const base = JSON.stringify({ v: 4, content, sha256: jsonDigest(content) });
const source = {
  page: sheet.page, zone: id, anchor: guideAnchor(sheet, sheet.zones[0]),
  activity: { layout: 'arithmetic', expressions: [hit], groups: [[cell]], fields: [[0]], sequence: [0],
    heading: '算一算', badge: '6' },
  grading: sampleGrading(['45'], [cell]),
  paper: { v: 1, submit: { image: 'optional', widths: ['wide'], roles: ['digits'] }, rows: [{ cells: [cell], prompt: hit, lines: 1, blanks: [{ label: '得数', kind: 'digits' }],
    sheet: { v: 1, id: 'sheet-test-calc', params: {} } }] },
  feedback: { complete: '两步合起来算出来了。', retry: '再看看凑十后还要加几。' },
  prep: [{ method, goal: '凑十', when: '跨十困难', needs: '会分数', hint: '看个位', stop: '让孩子接着算' }],
  teaching: { intent: '会跨十相加', parts: [{ hit, focus: '把七分成二和五', facts: ['三十八再加二就是四十'],
    needs: '会凑十', difficulty: '记住剩下的五', misconception: '重复加二', evidence: '说出剩下的数',
    approaches: [{ name: '凑十', method, when: '卡住', check: '知道差几到四十', hint: '先加几', stop: '让孩子算' }] }] },
  explanation: {
    targets: { [hit]: [[120, 260, 430, 340]] },
    methods: [{ id: method, name: method, steps: [{ hit, hintSteps: 1, partSteps: 2, say: '先凑十。' }, { say: '再加五。', write: [{ at: cell, text: '45' }] }] }],
    follow: { v: 1, entries: [{ kind: 'lesson', hit, title: '三十八加七', frames: [
      { phase: 'ready', gesture: 'tap', caption: '看加号', speech: '哪一个是加号？', ms: 0 },
      { phase: 'count', gesture: 'swipe', caption: '先到四十', speech: '先从七里借出二。', ms: 340 },
      { phase: 'fill', caption: '再加五', speech: '四十再加五。', demo: ['38 + 7 = 45'], ms: 1660 },
    ] }] },
  },
};
const compile = (q: typeof source) => addStage(compileGuideUnit(base, [{ name: id + '.json', text: JSON.stringify(q) }]).content);
const bad = structuredClone(source);
bad.explanation.follow.entries[0].frames[1].gesture = 'tap';
assert.throws(() => compile(bad), /76-1.6.*第 2 帧/);
const wrong = structuredClone(source);
wrong.explanation.follow.entries[0].frames[2].demo = ['37 + 8 = 45'];
assert.throws(() => compile(wrong), /口算跟学示范与题面不符/, '得数相同也不能沿用别题的示范');
const built = compile(source);
assert.equal(bookPlan(id), undefined);
// 普通题也会检查圈画和摆放笔迹。两个不同题号不能让孩子写在同一格。
function addNeighbor(name: string, field: string) {
  const copy = structuredClone(built);
  const q = JSON.parse(JSON.stringify(copy.pages[0].zones[0]), (_, value) => value === cell ? field : value);
  q.id = name;
  copy.pages[0].zones.push(q);
  return activityIndex(copy, false);
}
assert.throws(() => addNeighbor('76-1-6', '另一空'), /同一个附卷格/);
assert.throws(() => addNeighbor('另题', '76-1-6-圈画0'), /与附卷笔迹使用同一格/);
assert.throws(() => addNeighbor('另题', cell), /同一个作答格/);
assert.throws(() => addNeighbor('长'.repeat(41), '另一空'), /无法保存附卷笔迹/);
assert.equal(addNeighbor('另题', '另一空').rows.size, 2);

const zones = built.pages as ZonePage[], script = zones[0].zones[0].explanation!.follow!;
const first = practiceSummary(zones);
assert.deepEqual(first.practiceZones, [id]);
assert.deepEqual(first.activities, Object.fromEntries(activityIndex(built, false).rows));
assert.doesNotMatch(JSON.stringify(first), /先到四十|重复加二|38 \+ 7 = 45|teacher|follow|feedback|answers|teaching|prep/);
const changed = structuredClone(source);
changed.activity.heading = '换个方法算一算';
const newer = compile(changed).pages as ZonePage[];
const second = practiceSummary(newer);
const revision = (pages: ZonePage[]) => kidBookLines('数学', [], pages).revision;
assert.notEqual(revision(zones), revision(newer), '只改题面也要拒绝旧页交卷');
const revised = structuredClone(zones);
revised[0].zones[0].teacher!.paper!.rows[0].sheet.params = { heading: '改了卷面' };
assert.notEqual(revision(zones), revision(revised), '只换答卷参数也要拒绝旧页交卷');
const legacy = structuredClone(built);
delete legacy.pages[0].zones[0].teacher!.paper;
delete legacy.pages[0].zones[0].teacher!.grading;
assert.throws(() => activityIndex(legacy, false), /缺少独立答卷/);
assert.deepEqual(practiceSummary(legacy.pages as ZonePage[]).practiceZones, []);
function invalidRow(change: (row: IndependentRow) => void, error: RegExp) {
  const copy = structuredClone(built);
  change(copy.pages[0].zones[0].teacher!.paper!.rows[0]);
  assert.throws(() => activityIndex(copy, false), error);
}
invalidRow(row => { row.cells[0] = '换格'; }, /随书格序/);
invalidRow(row => { row.blanks[0] = { kind: 'record', label: '替换' }; }, /手写格/);
invalidRow(row => { row.oral = { cell: 0, hint: '口述' }; }, /口述/);
invalidRow(row => { row.oral = { cell: 'question', hint: '口述' }; }, /口述/);
invalidRow(row => { row.work = true; row.sheet.draft = true; }, /列式/);
const paper = IndependentPaperSchema.parse(source.paper);
const row = paper.rows[0];
for (const body of [
  { ...row, cells: [cell, cell], blanks: [...row.blanks, ...row.blanks] },
  { ...row, sheet: { ...row.sheet, params: { nested: [{ answers: [45] }] } } },
  { ...row, sheet: { ...row.sheet, judge: 'teacher-only' } },
  { ...row, crop: [1, 2, 3, 4], sheet: { ...row.sheet, draft: true } },
  { ...row, oral: { cell: 1, hint: '越界' } },
]) assert.equal(IndependentPaperSchema.safeParse({ ...paper, rows: [body] }).success, false);
const joined = IndependentPaperSchema.parse({ v: 1, whole: true, submit: { image: 'full', widths: ['wide', 'wide'], roles: ['digits', 'digits'] }, rows: [{ ...row,
  cells: [cell, '另格'], blanks: [...row.blanks, ...row.blanks] }] });
checkIndependentPaper(id, joined, [[cell], ['另格']]);
assert.throws(() => checkIndependentPaper(id, joined, [['另格'], [cell]]), /格序/);
assert.throws(() => checkIndependentPaper(id, { ...joined, whole: undefined }, [[cell], ['另格']]), /格序/);
const edit = structuredClone(zones);
edit[0].zones[0].teacher!.teaching!.intent = '改过的备课';
assert.equal(revision(zones), revision(edit));
assert.deepEqual(lessonActivities(edit)[id], first.activities[id]);
const missing = structuredClone(zones);
delete missing[0].zones[0].explanation!.follow;
assert.deepEqual(practiceSummary(missing).practiceZones, [], '无跟学稿的题不能交卷');
assert.deepEqual(practiceSummary([...zones, ...newer]).practiceZones, [], '遇到重号，不能任选一题给孩子');

// 两册的修订号独立。缺题或缺跟学稿要拒绝，局部包也不能冒充整册。
const lower = structuredClone(built);
lower.source.sha256 = MATH_2B_SOURCE;
lower.source.pages = 106;
lower.revision = 5;
assert.equal(checkedActivityIndex(lower, false).rows.size, 1);
assert.throws(() => checkedActivityIndex(lower), /完整的 97 页/);
const lowerQ = lower.pages[0].zones[0];
delete lowerQ.teacher!.feedback;
assert.throws(() => checkedActivityIndex(lower, false), /交卷题缺少讲评/);
lowerQ.teacher!.feedback = source.feedback;
delete lowerQ.explanation!.follow;
assert.throws(() => checkedActivityIndex(lower, false), /缺少跟学脚本/);
delete lowerQ.teacher;
delete lowerQ.explanation;
assert.throws(() => checkedActivityIndex(lower, false), /缺少互动题/);
const noStage = structuredClone(zones);
delete noStage[0].zones[0].explanation!.follow!.entries[0].stage;
for (const book of [SQUARES_SOURCE, MATH_2B_SOURCE]) {
  assert.deepEqual(Object.keys(lessonActivities(noStage, book)), []);
  assert.deepEqual(practiceSummary(noStage, book).practiceZones, []);
}

// 图中小表保留原格与点读层级。位置变了要重审，旁边的整题不能借格。
const nestedPage = structuredClone(sheet);
const question = nestedPage.zones[0];
question.children = [{ kind: 'sub', id: id + '.1', label: '算式', box: question.box,
  children: [{ kind: 'table', id: id + '.1.1', label: '表格', box: question.box, regions: question.regions }] }];
delete question.regions;
const sub = question.children[0].children![0];
const fromTable = { ...source, anchor: guideAnchor(nestedPage, question, true), explanation: { ...source.explanation, nested: true } };
const nestedCompile = (q: typeof source) => {
  const n = { ...content, source: { ...content.source, sha256: MATH_2B_SOURCE }, pages: [nestedPage] };
  return compileGuideUnit(JSON.stringify({ v: 4, content: n, sha256: jsonDigest(n) }), [{ name: id, text: JSON.stringify(q) }]).content;
};
assert.throws(() => nestedCompile({ ...source, anchor: guideAnchor(nestedPage, question) }), /找不到示范格/);
const packed = addStage(nestedCompile(fromTable));
const nestedZones = packed.pages as ZonePage[];
const kid = zonesKidPage(nestedZones[0]);
assert.deepEqual(zonePageProblems(nestedZones[0]), []);
assert.equal(kid.zones[0].regions, undefined);
assert.equal(kid.zones[0].children![0].children![0].regions![0].id, cell);
withBookActivities(practiceSummary(nestedZones, MATH_2B_SOURCE).activities, () => {
  const [paper] = practicePage(bookGuideAreas(kid));
  assert.deepEqual(paper.groups, [['81.' + cell]]);
  assert.equal(squareRule(nestedZones[0], id)?.answers.get('81.' + cell), '45');
  const pos = BookPracticePositionSchema.parse({ base: '数学', revision: 'b'.repeat(16), key: paper.parts[0].key,
    square: { cell: '81.' + cell, phase: 'count', step: 1 } });
  assert.match(squareContext(pos, nestedZones)!.where, /先到四十/);
});
sub.regions![0].box[0]++;
assert.throws(() => nestedCompile(fromTable), /核对定位/);
sub.kind = 'column';
assert.equal(exerciseRegions(question, true)[0].id, cell, '例题中回顾栏目内的答格也属于整题');
sub.kind = 'problem';
assert.deepEqual(exerciseRegions(question, true), []);

// 同号题交错等待。完成、抛错和嵌套检查都要回到进入时的版本。
await Promise.all([first, second].map(({ activities }, i) => withBookActivities(activities, async () => {
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(bookPlan(id), activities[id]);
  assert.equal(bookPlan('76-1.2'), undefined);
  assert.deepEqual(pageZones(81), [id]);
  assert.throws(() => withBookActivities({}, () => {
    assert.equal(bookPlan(id), undefined);
    throw Error('结束审稿');
  }), /结束审稿/);
  await Promise.resolve();
  const plan = bookPlan(id);
  assert.ok(plan && 'heading' in plan);
  assert.equal(plan.heading, i ? changed.activity.heading : source.activity.heading);
})));
assert.equal(bookPlan(id), undefined);

const root = await mkdtemp(join(tmpdir(), 'cotutor-new-activity-'));
try {
  // 两份新原件与二上三图共用题号、页号，还彼此共用格名。新册从首版就带自己的跟学稿。
  const books = ['a', 'c'].map(letter => {
    const content = structuredClone(built);
    content.source.sha256 = letter.repeat(64);
    content.revision = 1;
    content.lessons = [{ title: '新课', unit: null, no: '一', kind: 'lesson', from: 76, to: 76, pages: [81, 81] }];
    content.pages[0].zones[0].id = SQUARES_ZONE;
    const pack = { v: 4 as const, content, sha256: jsonDigest(content) };
    assert.equal(interactiveMath(content), true);
    assert.equal(checkGuideRelease(pack), INDEPENDENT_MIN_VERSION);
    assert.throws(() => checkGuideRelease(pack, '0.6.32'), /低估/);
    const scripts = toolScripts(pack).map(s => s.id === source.grading.id ? { ...s, bytes: source.grading.bytes, sha256: source.grading.sha256 } : ({ ...s, bytes: 10, sha256: 'e'.repeat(64) }));
    assert.throws(() => toolIndex('local', pack, []), /缺失/);
    const { bindings } = JSON.parse(toolIndex('local', pack, scripts)!.toString());
    const answers = bindings.filter((b: { slot: string }) => b.slot === 'answer');
    assert.equal(answers.length, 1);
    const binding = answers[0];
    assert.deepEqual([binding.zone, binding.start, binding.hit, binding.slot, binding.id, binding.modes],
      [SQUARES_ZONE, 0, null, 'answer', 'sheet-test-calc', ['answer']]);
    const incomplete = structuredClone(content);
    const q = incomplete.pages[0].zones[0];
    delete q.explanation!.follow!.entries[0].stage;
    assert.throws(() => checkGuideRelease({ ...pack, content: incomplete }), /缺少部分教具编排/);
    delete q.explanation!.follow;
    assert.throws(() => activityIndex(incomplete), /缺少跟学脚本/);
    assert.deepEqual(Object.keys(lessonActivities(incomplete.pages as ZonePage[], content.source.sha256)), []);
    delete q.teacher;
    assert.deepEqual(Object.keys(lessonActivities(incomplete.pages as ZonePage[], content.source.sha256)), [], '不能借用二上同号题的题面');
    delete q.explanation;
    assert.equal(interactiveMath(incomplete), false, '纯分块不触发整册讲稿校验');
    assert.throws(() => activityIndex(incomplete), /整题缺少/);
    const partial = structuredClone(content);
    partial.lessons.push({ title: '另一课', unit: null, no: '二', kind: 'lesson', from: 77, to: 77, pages: [82, 82] });
    assert.throws(() => activityIndex(partial), /整册缺少/);
    assert.equal(activityIndex(partial, false).rows.size, 1);
    return content;
  });
  // 口算题只可换跟学图，原先的讲解节拍、动作、答卷和批改都留在原布局。
  {
    const content = structuredClone(books[0]), sha = content.source.sha256;
    const pages = content.pages as ZonePage[], summary = practiceSummary(pages, sha);
    const follow = pages[0].zones[0].explanation!.follow!, entry = follow.entries[0];
    assert.ok(entry.kind === 'lesson' && entry.stage);
    const stage = entry.stage;
    const frames = () => withBookActivities(summary.activities, () => followFrames(SQUARES_ZONE, 0, follow), sha);
    const old = frames();
    assert.equal(old.length, 3);
    stage.instrument = { id: 'custom-picture', api: 2, modes: ['guide'], slot: 'board', params: {}, stateVersion: 1 };
    const release = () => ({ v: 4 as const, content, sha256: jsonDigest(content) });
    assert.deepEqual(LessonStageSchema.parse(stage), stage);
    assert.equal(checkGuideRelease(release()), INDEPENDENT_MIN_VERSION);
    assert.throws(() => checkGuideRelease(release(), '0.6.16'), /低估/);
    assert.deepEqual(frames(), old.map(f => ({ ...f, instrument: stage.instrument })));
    assert.deepEqual(practiceSummary(pages, sha), summary);
    for (const bad of [{ api: 1 }, { modes: ['guide', 'paper'] }])
      assert.throws(() => LessonStageSchema.parse({ ...stage, instrument: { ...stage.instrument, ...bad } }));
    assert.throws(() => LessonStageSchema.parse({ ...stage, picture: { kind: 'mathLesson' } }));
    const initial = stage.beats[0];
    stage.beats[0] = { ...initial, revealed: [cell] };
    assert.throws(() => checkGuideRelease(release()), /编排/);
    stage.beats[0] = { ...initial, action: { gesture: 'swipe', from: [0, 0], to: [100, 100] } };
    assert.throws(() => checkGuideRelease(release()), /编排/);
  }
  await Promise.all(books.map(({ pages, source: { sha256 } }, i) => {
    const sheets = pages as ZonePage[];
    const { activities } = practiceSummary(sheets, sha256);
    return withBookActivities(activities, async () => {
      const plan = bookPlan(SQUARES_ZONE);
      assert.equal(plan?.layout, 'arithmetic');
      const rule = squareRule(sheets[0], SQUARES_ZONE)!;
      const key = '81.' + cell;
      const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
        kind: 'book', id: '新课.pdf#81', src: '新课.pdf', title: '新课', layout: 'math', pages: [81],
        cut: 0, pick: false, notebook: { source: sha256, tops: [0] },
      } } }));
      assert.ok(page?.kind === 'book');
      const item = { cell: key, strokes: [[[10, 10], [50, 80]]] as [number, number][][] };
      await updateSheet(root, sha256, 81, s => { s.cells[key] = item.strokes; return true; });
      await rememberSquareHelp(root, key, i ? 'shown' : 'guided', rule);
      const result = await gradeSquares(root, page, '模拟', async () => ({ ok: true, text: i ? '44' : '45', ms: 1 }), item, rule, undefined, undefined, testSheet(rule, [item]));
      assert.equal(result.medal, !i);
      assert.equal((await lessonGrades(root, sheets))[SQUARES_ZONE].medal, !i);
      const history = await squareHistory(root, key, sheets);
      assert.equal(history.help, i ? 'shown' : 'guided');
      assert.equal(history.accepted, i ? undefined : 'guided');
    }, sha256);
  }));
  assert.deepEqual((await readSheet(root, SQUARES_SOURCE, 81)).cells, {});
  await withBookActivities(first.activities, async () => {
    const [part] = pageParts(id), [key] = part.cells;
    assert.equal(key, '81.' + cell);
    assert.deepEqual(followFrames(id, 0), []);
    const frames = followFrames(id, 0, script);
    assert.equal(frames[1].ms, 340);
    assert.ok(frames[1].picture.kind === 'arithmetic');
    assert.equal(frames[1].picture.clue, '38 + 2 = 40，40 + 5 = □');
    assert.deepEqual(pageCues(id, 0, script), source.explanation.follow.entries[0].frames.map(f => f.speech));
    const pos = BookPracticePositionSchema.parse({ base: '数学', revision: 'a'.repeat(16), key: part.key,
      square: { cell: key, phase: 'count', step: 1 } });
    const context = squareContext(pos, zones)!;
    assert.match(context.where, /先到四十.*先从七里借出二/);
    assert.match(context.teacher.join(''), /把七分成二和五/);
    const rule = squareRule(zones[0], id);
    assert.ok(rule);
    assert.equal(rule.answers.get(key), '45');
    assert.deepEqual(rule.feedback, source.feedback);
    const wrong = structuredClone(zones[0]);
    wrong.zones[0].explanation!.methods[0].steps[1].write![0].text = '47';
    assert.equal(squareRule(wrong, id)?.answers.get(key), '45', '不能拿示范作批改依据');
    delete wrong.zones[0].teacher!.grading;
    assert.deepEqual(practiceSummary([wrong]).activities, {}, '缺判据的题不能作答');
    const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
      kind: 'book', id: '数学.pdf#81', src: '数学.pdf', title: '口算', layout: 'math', pages: [81],
      cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
    } } }));
    assert.ok(page?.kind === 'book');
    const item = { cell: key, strokes: [[[10, 10], [50, 80]]] as [number, number][][] };
    await updateSheet(root, SQUARES_SOURCE, 81, s => { s.cells[key] = item.strokes; return true; });
    const result = await gradeSquares(root, page, '模拟', async () => ({ ok: true, text: '45', ms: 1 }), item, rule, undefined, undefined, testSheet(rule, [item]));
    assert.equal(result.medal, true);
    assert.equal((await lessonGrades(root, zones))[id].medal, true);
    const lowerPage = { ...page, notebook: { source: MATH_2B_SOURCE, tops: [0] } };
    const lowerPlans = practiceSummary(zones, MATH_2B_SOURCE);
    await withBookActivities(lowerPlans.activities, async () => {
      assert.equal((await lessonGrades(root, zones))[id].medal, false);
      assert.equal(await withWritingActivities(root, MATH_2B_SOURCE, 81, () => bookPlan('76-1.2')), undefined);
      await updateSheet(root, MATH_2B_SOURCE, 81, s => { s.cells[key] = item.strokes; return true; });
      await rememberSquareHelp(root, key, 'guided', rule);
      assert.deepEqual(await squareHistory(root, key, zones), { help: 'guided' });
      const graded = await gradeSquares(root, lowerPage, '模拟', async () => ({ ok: true, text: '45', ms: 1 }), item, rule, undefined, undefined, testSheet(rule, [item]));
      assert.equal(graded.medal, true);
      assert.deepEqual(await squareHistory(root, key, zones), { help: 'guided', accepted: 'guided' });
      await updateSheet(root, MATH_2B_SOURCE, 81, s => { delete s.cells[key]; return true; });
      assert.equal((await lessonGrades(root, zones))[id].medal, false);
    }, MATH_2B_SOURCE);
    assert.deepEqual(await squareHistory(root, key, zones), { help: undefined, accepted: 'direct' });
    const other = await withBookActivities(second.activities, () => lessonGrades(root, newer));
    assert.equal(other[id].medal, false, '同号、同格、同得数也不能借用另一题的凭据');
    assert.equal((await lessonGrades(root, zones))[id].medal, true);
  });
} finally {
  await rm(root, { recursive: true, force: true });
}
assert.equal(bookPlan(id), undefined);
