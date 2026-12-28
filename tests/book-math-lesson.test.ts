/** 用虚构教材核对逐问教具，涵盖无格的观察、附卷点选、下层印刷格和服务器验算。 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { bookGuideAreas, guideHit } from '../src/chalk/kit/book-guide.ts';
import { compileActivity } from '../src/memory/textbook-activity-index.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares } from '../src/runtime/journal/book-grid-grade.ts';
import { checkBookActivities, checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { gradeMathBlank } from '../src/runtime/journal/book-math-lesson-grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { renderLayout } from '../src/schema/book-lesson-layout.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { addStage } from './_book-layout.ts';
import { drawingKinds } from '../src/memory/textbook-stage.ts';
import samples from './fixtures/math-drawings.json' with { type: 'json' };
import { lessonDrawing, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { mathChoice, mathMark, toggleChoice } from '../src/schema/book-math-lesson.ts';
import { firstProducts, independentSteps, reduceExpression } from '../src/schema/book-math-order.ts';
import { dependsOnRow } from '../src/schema/book-row-check.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { zonesKidPage, type PackedPage, type ZonePage } from '../src/schema/index.ts';
import { practicePage } from '../src/ui/stage/book-practice-questions.ts';

assert.deepEqual(reduceExpression(' 30 - 12÷ 3 ')?.lines, ['30−4', '26']);
assert.deepEqual(reduceExpression('（30−12）÷3')?.lines, ['18÷3', '6']);
assert.deepEqual(reduceExpression('16÷2×4')?.lines, ['8×4', '32']);
assert.deepEqual(reduceExpression('30−21+13')?.lines, ['9+13', '22']);
assert.deepEqual(reduceExpression('7×(3+12÷2)')?.lines, ['7×(3+6)', '7×9', '63']);
assert.deepEqual(reduceExpression('96÷12+4×2')?.lines, ['8+4×2', '8+8', '16']);
assert.deepEqual(independentSteps('96÷12+4×2')?.lines, ['8+4×2', '96÷12+8', '8+8']);
const nested = reduceExpression('96÷［（12＋4）×2］')!;
assert.deepEqual(nested.lines, ['96÷[16×2]', '96÷32', '3']);
assert.deepEqual(nested.rows.map(r => r.line.slice(r.left, r.right)), ['12+4', '16×2', '96÷32']);
assert.deepEqual(reduceExpression('96÷(12+4)×2')?.lines, ['96÷16×2', '6×2', '12']);
assert.deepEqual(reduceExpression('940×[128−(154−31)]')?.lines, ['940×[128−123]', '940×5', '4700']);
assert.deepEqual(reduceExpression('168÷[(28+44)÷9]')?.lines, ['168÷[72÷9]', '168÷8', '21']);
assert.deepEqual(independentSteps('(72−4)×(6÷3)')?.lines, ['68×(6÷3)', '(72−4)×2', '68×2']);
assert.equal(independentSteps('72−4×(6÷3)'), undefined);
assert.deepEqual(firstProducts('3×8−12÷4')?.lines, ['24−12÷4', '3×8−3', '24−3']);
for (const bad of ['[(1+2)]', '1[1+2]', '([1+2]+3)', '[4+[2+1]]', '[(5−3]×2)', '[(3+4)]6', '[3×2](6−4)',
  '[3+4', '3+4]', '3+[]', '5÷[(4−2)−2]', '1(1+2)', '(1+2)1', '(1+2)(3+4)', '1+(2+(3−1))', '-5+6', '01×3', '(3)', '8÷0', '7÷3',
  '9×', '999999+1', '8÷4−5', '22.5+1', 'alert(9)', '3++8', '3÷(2−2)', '1+1+1+1+1+1+1'])
  assert.equal(reduceExpression(bad), undefined, bad);
assert.equal(mathChoice([[[2, 0]]], ['甲', '乙']), '乙');
for (const pt of [0, 1.5, 3]) assert.equal(mathChoice([[[pt, 0]]], ['甲', '乙']), undefined);
assert.equal(mathChoice([[[1, 0], [1, 0]]], ['甲', '乙']), undefined);

const select = { kind:'choice' as const, label:'哪些可以', choices:['一','二','三'], many:true as const };
const both = toggleChoice(select,toggleChoice(select,[],2),0);
assert.deepEqual(both,[[[1,0]],[[3,0]]]);
assert.equal(mathMark(select,both.slice().reverse()),'一、三');
assert.equal(mathMark(select,toggleChoice(select,both,0)),'三');
assert.equal(mathMark(select,[[[2,0]],[[2,0]]]),undefined);
assert.equal(mathMark(select,[[[1,0]],[[3,2]]]),undefined);
assert.equal(mathMark({...select,many:undefined},both),undefined);

const sha256 = 'e'.repeat(64), id = '3-2', method = '拆成两项', hit = '比一比', printed = '3-结果';
const sheet: PackedPage = {
  page: 7, printed: 3, kind: '正文', name: '3', base: 'a'.repeat(64),
  zones: [{ id, kind: 'problem', label: '先观察再计算', box: [100, 100, 800, 500],
    children: [{ id: '3-2.1', kind: 'figure', label: '表格', box: [140, 300, 750, 430],
      regions: [{ id: printed, kind: 'write', label: '得数', box: [500, 315, 600, 410], cell: 'table' }] }] }],
};
const content = { source: { sha256, bytes: 10, pages: 10 }, extractor: 1, revision: 1,
  layout: 'math', toc: [], lessons: [{ title: '算式', unit: null, no: '一', kind: 'lesson', from: 3, to: 3, pages: [7, 7] }], pages: [sheet] };
const base = JSON.stringify({ v: 4, content, sha256: jsonDigest(content) });
const tap = (caption: string) => ({ phase: 'ready', gesture: 'tap', caption, speech: caption + '。', ms: 0 });
const show = (speech: string, line: string) => ({ phase: 'fill', caption: '核对', speech, demo: [line], ms: 1600 });
const src = {
  page: 7, zone: id, anchor: guideAnchor(sheet, sheet.zones[0]),
  activity: { layout: 'mathLesson', heading: '想一想，算一算', badge: '2', pencil: 280,
    groups: [['先算', '第一行', '第二行', printed]], fields: [[], [0, 1, 2, 3]], sequence: [0, 1],
    parts: [
      { prompt: '两边分别有什么运算？', tool: { kind: 'tiles', items: ['左边', '右边'] }, lines: 1, blanks: [] },
      { prompt: '计算 3×8−12÷4', tool: { kind: 'order', expression: '3×8−12÷4' }, lines: 1,
        blanks: [{ label: '先算', kind: 'choice', choices: ['3×8', '8−12', '12÷4'] },
          { label: '第一行', kind: 'expression' }, { label: '第二行', kind: 'expression' }, { label: '结果', kind: 'digits' }] },
    ], printed: [printed], keys: [['3×8', '12÷4'], ['24−12÷4'], ['24−3'], ['21']] },
  feedback: { complete: '两项都算出来后再相减。', retry: '看看减号两边各还剩下什么。' },
  prep: [{ method, goal: '分清两项', when: '先做了减法', needs: '表内乘除', hint: '找到减号', stop: '孩子说出两项' }],
  teaching: { intent: '能解释为什么最后做减法', parts: ['先看', hit].map(hit => ({
    hit, focus: '分清减号两边', facts: ['减号左边是积，右边是商'], needs: '会算积与商', difficulty: '先乘除',
    misconception: '从左往右一直算', evidence: '保留减号', approaches: [
      { name: '分项', method, when: '不知道先算哪一步', check: '能找到减号', hint: '先分别算出两个数', stop: '让孩子接着算' },
    ],
  })) },
  explanation: {
    targets: { 先看: [[120, 150, 490, 220]], [hit]: [[120, 285, 600, 430]] },
    methods: [{ id: method, name: method, steps: [
      { hit: '先看', hintSteps: 1, partSteps: 2, say: '减号两边各有什么？' }, { say: '积和商。' },
      { hit, hintSteps: 1, partSteps: 2, say: '减号先保留。' }, { say: '这两个数相减得二十一。', write: [{ at: printed, text: '21' }] },
    ] }],
    follow: { v: 1, entries: [
      { kind: 'lesson', hit: '先看', title: '观察算式', frames: [tap('看左边'), tap('看右边'), show('说说看。', '积减商')] },
      { kind: 'lesson', hit, title: '计算', frames: [tap('先乘'), tap('再除'), tap('最后相减'), show('相差二十一。', '3×8−12÷4=21')] },
    ] },
  },
};
const compile = (source: unknown) => compileGuideUnit(base, [{ name: id + '.json', text: JSON.stringify(source) }]);
// 含随书画法的测试题按实际选择的题型编排，避免直接用半成品模拟已安装的课。
function sheets(unit: ReturnType<typeof compile>) {
  const { pages } = addStage(unit.content);
  const follow = pages[0].zones[0].explanation!.follow!;
  const kinds = drawingKinds(follow);
  follow.drawings = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(samples).filter(([k]) => kinds.has(k)))));
  return pages as ZonePage[];
}
function reject(change: (item: typeof src) => void, reason: RegExp) {
  const item = structuredClone(src);
  change(item);
  assert.throws(() => compile(item), reason);
}
reject(x => { x.activity.keys.pop(); }, /核对依据/);
reject(x => { x.activity.keys[0].pop(); }, /先算哪一步/);
reject(x => { x.activity.keys[1] = ['3×8−12']; }, /脱式各行/);
reject(x => { x.explanation.methods[0].steps[3].write![0].text = '22'; }, /原格示范/);
reject(x => { x.activity.parts[1].tool.expression = '8×3−12÷4'; }, /脱式示范/);
reject(x => { x.activity.fields[1].reverse(); }, /小问没有对应/);
reject(x => { x.activity.pencil = undefined!; }, /入口/);
// 教材说明、独立表格和人物对话仅在挂上逐问讲稿后提供跟学入口。
for (const kind of ['note', 'table', 'bubble'] as const) {
  const explainer = structuredClone(content);
  explainer.pages[0].zones[0].kind = kind;
  withBookActivities({},()=>{
    assert.equal(practicePage(bookGuideAreas(zonesKidPage(explainer.pages[0] as ZonePage))).length,0);
  },sha256);
  const illustrated = { ...src, anchor:guideAnchor(explainer.pages[0],explainer.pages[0].zones[0]) };
  const asReading = sheets(compileGuideUnit(JSON.stringify({v:4,content:explainer,sha256:jsonDigest(explainer)}),
    [{ name:id+'.json',text:JSON.stringify(illustrated) }]));
  withBookActivities(practiceSummary(asReading,sha256).activities,()=>{
    assert.equal(mathLessonPlan(id)?.kind,kind);
    assert.equal(practicePage(bookGuideAreas(zonesKidPage(asReading[0]))).length,1);
  },sha256);
}
// 实测和调查写进原格，不生成标准答案。题稿也不能让讲解覆盖孩子自己的记录。
const notes = structuredClone(src);
const notesBase = structuredClone(content);
const noteId = '3-实测';
notesBase.pages[0].zones[0].children![0].regions!.push({ id:noteId, kind:'write', label:'自己量的长度',
  box:[620,315,720,410], cell:'table' });
Object.assign(notes.activity, { notes:[noteId] });
notes.anchor = guideAnchor(notesBase.pages[0],notesBase.pages[0].zones[0]);
const notePages = () => sheets(compileGuideUnit(JSON.stringify({v:4,content:notesBase,sha256:jsonDigest(notesBase)}),
  [{ name:id+'.json',text:JSON.stringify(notes) }]));
const observed = practiceSummary(notePages(),sha256).activities;
withBookActivities(observed,()=>{
  assert.deepEqual(mathLessonPlan(id)!.notes,[noteId]);
  const rule = squareRule(notePages()[0],id)!;
  assert.equal(rule.answers.size,4);
  assert.equal(rule.answers.has('7.'+noteId),false);
},sha256);
for (const invalid of [[printed],[noteId,noteId],['不存在的空格']]) {
  Object.assign(notes.activity,{notes:invalid});
  assert.throws(notePages,/观察记录|原题不符/);
}
Object.assign(notes.activity,{notes:[noteId]});
notes.explanation.methods[0].steps[3].write!.push({at:noteId,text:'20'});
assert.throws(notePages,/观察记录|以外的格子/);
// 原图把中间一步拆成三格，其中减号只有一条横笔。预印一个数时不必重复写。
const stem = structuredClone(src);
const split = ['8', '−', '3', '5'];
stem.activity.keys = split.map(v => [v]);
stem.activity.parts[1].tool.expression = '2×4−3';
stem.activity.parts[1].prompt = '计算 2×4−3';
stem.activity.parts[1].blanks = ['第一个数', '运算符', '第二个数', '结果'].map((label, i) => ({ label, kind: i === 1 ? 'text' : 'digits' }));
stem.explanation.methods[0].steps[3].write![0].text = '5';
stem.explanation.follow.entries[1].frames = [tap('先乘'), tap('再减'), show('还剩五。', '2×4−3=5')];
const form = ['=□□□', '=□'];
Object.assign(stem.activity.parts[1], { form });
const splitPages = sheets(compile(stem));
withBookActivities(practiceSummary(splitPages, sha256).activities, () => {
  const part = pageParts(id)[1];
  assert.deepEqual(revealedAnswers(part, 0), []);
  assert.deepEqual(revealedAnswers(part, 1), part.cells.slice(0, 3));
  assert.deepEqual(revealedAnswers(part, 2), part.cells);
}, sha256);
form[0] = '=□□3';
assert.throws(() => compile(stem), /预印部分/);
form[0] = '=□□□';
stem.activity.keys[1] = ['+'];
assert.throws(() => compile(stem), /补齐的脱式/);
const draft = compile(src);
assert.throws(() => checkGuideRelease(draft), /缺少部分教具编排/);
const { tiles, order } = samples;
const plan = compileActivity(draft.content.pages[0].page, draft.content.pages[0].zones[0], undefined, sha256);
const entries = withBookActivities({[id]:plan}, () => pageParts(id).map((part, i) => {
  const drawing = lessonDrawing(id, part.start)!;
  const follow = draft.content.pages[0].zones[0].explanation!.follow!;
  assert.deepEqual(followFrames(id, part.start, follow), []);
  const entry = follow.entries[i];
  assert.ok(entry.kind === 'lesson');
  const frames = renderLayout(drawing, entry);
  return { kind: 'lesson', hit: follow.entries[i].hit, picture: frames[0].picture,
    beats: frames.map(({ step, action }) => ({
      step, action, note: drawing.frames[step].note, revealed: revealedAnswers(part, step),
    })) };
}), sha256);
const staged = (drawings?: unknown) => compileGuideUnit(base, [{ name: id + '.json', text: JSON.stringify(src) }], [],
  JSON.stringify({ v: 1, source: sha256, drawings, questions: [{ zone: id, anchor: src.anchor, entries }] }));
assert.throws(() => staged(), /缺少教具画法/);
assert.throws(() => staged({ tiles }), /缺少教具画法/);
assert.throws(() => staged({ tiles, order: { v: 1, parts: order.parts } }), /画法/);
const pack = staged({ tiles, order });
assert.equal(checkGuideRelease(pack), '0.6.15');
assert.throws(() => checkGuideRelease(pack, '0.6.14'), /低估/);
assert.throws(() => checkBookActivities(pack.content, () => new Set()), /孩子端缺少/);
const { papers, positions } = checkBookActivities(pack.content,
  page => new Set(practicePage(bookGuideAreas(page)).map(q => q.zone)));
assert.equal(papers, 1);
assert.equal(positions, 4);
// 归在单元下却单列在纸质目录的实践课，必须能单独进入。普通小节不能掩盖整课缺页。
const fieldTrip = { ...structuredClone(pack.content), revision: 4 };
const extra = fieldTrip.lessons[0];
extra.parent = '实践单元';
fieldTrip.pages.unshift({ ...fieldTrip.pages[0], page: 6, name: '单元导读', printed: null, zones: [] });
fieldTrip.lessons.unshift({ title: extra.parent, unit: null, no: '1', kind: 'lesson', from: 2, to: 2, pages: [6, 6] });
assert.throws(() => checkBookActivities(fieldTrip), /没有整课入口/);
fieldTrip.toc = [1];
extra.toc = { n: 1, box: [10, 20, 220, 40] };
assert.equal(checkBookActivities(fieldTrip).lessons.length, 2);
fieldTrip.lessons[0].pages[1] = 7;
assert.equal(checkBookActivities(fieldTrip).lessons.length, 1);
const pages = pack.content.pages as ZonePage[];
const kid = zonesKidPage(pages[0]);
const summary = practiceSummary(pages, sha256);
assert.doesNotMatch(JSON.stringify([kid, summary]), /"keys"|先乘除|保留减号|两项都算出来/);
assert.doesNotMatch(JSON.stringify(summary), /24−3|相差二十一/);
// 同题两问分别带自己的画法，少发任一份都不能交付。
const illustrated = structuredClone(pack);
const illustratedFollow = illustrated.content.pages[0].zones[0].explanation!.follow!;
withBookActivities(summary.activities, () => {
  const [first, second] = pageParts(id);
  assert.deepEqual(followFrames(id, first.start, illustratedFollow)[0].drawing, tiles);
  assert.deepEqual(followFrames(id, second.start, illustratedFollow)[0].drawing, order);
}, sha256);
delete illustratedFollow.drawings!.tiles;
assert.throws(() => checkGuideRelease(illustrated), /画法与本题不符/);

const areas = bookGuideAreas(kid);
assert.equal(guideHit(areas, 320, 320)?.start, 2);
// 分母已印在书上，两空中的分子和必须为四。单格各自合法也不能把不同方案拼在一起。
const pairs = structuredClone(src);
const firstQuestion = pairs.activity.parts[0];
Object.assign(pairs.activity.parts[1], {
  prompt: '哪两个数合成四？', tool:firstQuestion.tool, coupled:true,
  blanks:[{kind:'digits',label:'第一份'},{kind:'digits',label:'第二份'}],
});
pairs.activity.groups = [['配对', printed]];
pairs.activity.fields[1] = [0,1];
pairs.activity.keys = [['1','2','3'],['3','2','1']];
pairs.explanation.methods[0].steps[3].write![0].text = '3';
pairs.explanation.follow.entries[1].frames = [tap('先想第一份'),tap('再想第二份'),show('还可以换。','1+3=4')];
const pairPages = sheets(compile(pairs));
// 多选可以与另一格配套。只有题稿明确标为原格时，才在原书填入文字。
const written = structuredClone(pairs);
const options = { ...select, onPage:true, choices:['1','2','3'] };
Object.assign(written.activity.parts[1].blanks[1],options);
written.activity.keys[1] = ['1、3','2','1'];
written.explanation.methods[0].steps[3].write![0].text = '1、3';
compile(written);
written.activity.keys[1][1] = '3、2';
assert.throws(() => compile(written), /按题面顺序/);
written.activity.keys[1][1] = '2';
Object.assign(written.activity.parts[1].blanks[1],{onPage:undefined});
assert.throws(() => compile(written), /选项与原格/);
const versions = structuredClone(pairs);
versions.activity.keys[0].pop();
assert.throws(() => compile(versions), /配套答案/);
versions.activity.keys = [['1','1'],['3','3']];
assert.throws(() => compile(versions), /配套解法/);

const root = await mkdtemp(join(tmpdir(), 'cotutor-step-'));
try {
  await withBookActivities(summary.activities, async () => {
    const [question] = practicePage(areas);
    assert.equal(question.parts.length, 2);
    const [intro, calc] = pageParts(id);
    assert.deepEqual(intro.cells, []);
    const frames = followFrames(id, calc.start, areas[0].script.follow);
    assert.equal(frames.length, 4);
    assert.equal(frames[0].action?.gesture, 'tap');
    assert.equal(frames[0].picture.kind, 'mathLesson');
    const plan = mathLessonPlan(id)!, rule = squareRule(pages[0], id)!;
    const check = (i: number, value: string) => gradeMathBlank(plan, calc.cells[i], value, rule.answers.get(calc.cells[i])!);
    assert.equal(check(0, '12÷4'), 'correct');
    assert.equal(check(0, '8−12'), 'retry');
    assert.equal(check(1, '＝ ３ x ８ - ３'), 'correct');
    assert.equal(check(1, '24−12/4'), 'correct');
    const bracket = (value: string) => gradeMathBlank(plan, calc.cells[1], value, JSON.stringify(['96÷[16×2]']));
    assert.equal(bracket('＝96÷（16×2）'), 'correct');
    assert.equal(bracket('96÷16×2'), 'retry');
    assert.equal(bracket('96÷32'), 'retry');
    const middle = (value: string) => gradeMathBlank(plan, calc.cells[1], value, JSON.stringify(['4/4−3/4']));
    assert.equal(middle('＝ ４／４ - ３／４'), 'correct');
    assert.equal(middle('4⁄4−¾'), 'correct');
    assert.equal(middle('4/4−2/4'), 'retry');
    assert.equal(middle('1/4'), 'retry');
    assert.equal(check(1, '21'), 'retry');
    assert.equal(check(2, '25−4'), 'retry');
    assert.equal(check(3, '?'), 'unclear');
    const context = squareContext({ base: '书', revision: '1'.repeat(16), key: calc.key,
      square: { cell: calc.cells[0], phase: 'write' } }, pages);
    assert.match(context!.teacher.join(''), /分清减号两边/);
    const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
      kind: 'book', id: '试题.pdf#7', src: '试题.pdf', title: '试题', layout: 'math',
      pages: [7], cut: 0, pick: false, notebook: { source: sha256, tops: [0] },
    } } }));
    assert.ok(page?.kind === 'book');
    let calls = 0;
    for (const [i, cell] of calc.cells.entries()) {
      const strokes: [number, number][][] = i ? [[[15, 10], [22, 95]]] : [[[3, 0]]];
      await updateSheet(root, sha256, 7, s => { s.cells[cell] = strokes; return true; });
      const result = await gradeSquares(root, page, '模拟', async () => {
        calls++;
        return { ok: true, text: ['', '3×8-3', '24-3', '21'][i], ms: 1 };
      }, { cell, strokes }, rule, undefined, undefined, {
        image: { data: Buffer.alloc(0), mime: 'image/jpeg' },
        fields: calc.cells.map((cell, i) => ({ cell, box: [50, 200 * i, 800, 200 * i + 160] })),
      });
      assert.equal(result.verdict, 'correct', cell);
      assert.equal(calls, i);
      assert.equal(result.medal, i === 3);
    }
  }, sha256);
  const checked = practiceSummary(pairPages, sha256);
  assert.doesNotMatch(JSON.stringify(checked), /"keys"/);
  await withBookActivities(checked.activities, async () => {
    const rule = squareRule(pairPages[0], id)!;
    const cells = pageParts(id)[1].cells;
    assert.ok(dependsOnRow(id) && dependsOnRow(id,cells[0]));
    const page = lessonPage(lessonStep(lessonInit(), { t:'act', act:{ k:'翻', page:{
      kind:'book', id:'试题.pdf#7', src:'试题.pdf', title:'试题', layout:'math', pages:[7], cut:0,
      pick:false, notebook:{source:sha256,tops:[0]},
    } } }));
    assert.ok(page?.kind === 'book');
    // 两个缩放比例来自四下 49 页的附卷和 66 页子题里的长横线。
    const narrow = structuredClone(pairPages[0]);
    const parent = narrow.zones[0], part = parent.children![0];
    parent.box = [80,240,920,310];
    part.box = [100,250,840,300];
    part.regions![0].box = [360,268,780,290];
    const small = squareRule(narrow, id)!;
    const tryInk = async (widths: number[], heights: number[], narrow = true) => {
      const dir = join(root, '试笔' + widths + heights + narrow);
      const items = cells.map((cell,i) => ({ cell, strokes: [[[3,6],[3 + widths[i],6 + heights[i]]]] as [number,number][][] }));
      await updateSheet(dir,sha256,7,s => { for (const {cell,strokes} of items) s.cells[cell] = strokes; return true; });
      let reads = 0;
      const result = await gradeSquares(dir,page,'模拟',async () => {
        reads++;
        return {ok:true,text:'1\n3',ms:1};
      },items,narrow ? small : rule,undefined,undefined,{image:{data:Buffer.alloc(0),mime:'image/jpeg'},
        fields:cells.map((cell,i)=>({cell,box:[50,200*i,800,200*i+160]}))});
      return [result.verdict, reads];
    };
    assert.deepEqual(await tryInk([141,89],[36,38]), ['correct',1]);
    assert.deepEqual(await tryInk([141,89],[36,38],false), ['unclear',0]);
    assert.deepEqual(await tryInk([0,0],[30,24]), ['correct',1]); // 竖笔也可能是 1
    assert.deepEqual(await tryInk([0,5],[0,10]), ['unclear',0]);
    assert.deepEqual(await tryInk([141,89],[0,0]), ['unclear',0]);
    const submit = async (a:number,b:number,one=false) => {
      const written = cells.map((cell,i) => ({cell,strokes:[[[10,20],[i ? b : a,91]]] as [number,number][][]}));
      await updateSheet(root,sha256,7,s => { for (const item of written) s.cells[item.cell] = item.strokes; return true; });
      return gradeSquares(root,page,'模拟',async()=>({ok:true,text:a+'\n'+b,ms:1}),one ? written.slice(0,1) : written,rule,
        undefined, undefined, { image:{data:Buffer.alloc(0),mime:'image/jpeg'},
          fields:cells.map((cell,i)=>({cell,box:[50,200*i,800,200*i+160]})) });
    };
    for (const a of [1,2,3]) assert.equal((await submit(a,4-a)).medal,true);
    assert.equal((await submit(2,1,true)).verdict,'pending');
    const mixed = await submit(2,1);
    assert.equal(mixed.verdict,'retry');
    assert.deepEqual(mixed.passed,[]);
    assert.deepEqual(mixed.corrections,cells);
  }, sha256);
} finally {
  await rm(root, { recursive: true, force: true });
}
console.log('逐问教具、混合运算和独立作答通过');
