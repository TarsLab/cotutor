/**
 * 换数、换格和换装法的合成探究题。走真实的分块编译、孩子入口、提问、重交和凭据恢复，
 * 识图只回传本轮指定的手写内容。原书和家庭记录不参与测试。
 */
import { addStage } from './_book-layout.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ProgramFrameSchema } from '../src/schema/book-program.ts';
import type { IndependentGrading } from '../src/schema/book-independent.ts';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bookGuideAreas } from '../src/chalk/kit/book-guide.ts';
import { guidePeek } from '../src/schema/book-explanation.ts';
import { pageHelp } from '../src/ui/stage/book-square-grade.ts';
import { practicePage } from '../src/ui/stage/book-practice-questions.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { exploreSteps } from '../src/schema/book-explore-steps.ts';
import { exploreMaterial, type ExploreTool } from '../src/schema/book-explore-source.ts';
import { clockDuration, clockFacts, clockTime, clockTrack, timeLabel, turnDelta, type ClockTool } from '../src/schema/book-explore-clock.ts';
import { columnChecks, columnFacts, columnResult, columnValue, validColumn, type ColumnTool } from '../src/schema/book-explore-column.ts';
import { rankFacts, validRank, type RankTool } from '../src/schema/book-explore-rank.ts';
import { abacusAt, abacusFacts, abacusValue, beadCount, shiftBeads, type AbacusTool } from '../src/schema/book-explore-abacus.ts';
import { axisFacts, axisTick, axisX, validAxis, type AxisTool } from '../src/schema/book-explore-axis.ts';
import { changeRod, countingStart, extremeValue, placeFacts, placeValue, readNumber, rodValue, validPlace, type PlaceTool } from '../src/schema/book-explore-place.ts';
import { ratioFacts, validRatio, type RatioTool } from '../src/schema/book-explore-ratio.ts';
import { matchesDivisionPair, inequalityDigits, cycleFacts, distribution, divisionFillings, divisionResult } from '../src/schema/book-explore-math.ts';
import { colorRow, measuredTime, showSeconds, workCells } from '../src/schema/book-explore-work.ts';
import { pageParts, paperNotes, decodeOral, encodeOral, MATH_2B_SOURCE } from '../src/schema/book-squares.ts';
import { zonesKidPage, BookPracticePositionSchema, type PackedPage, type ZonePage } from '../src/schema/index.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { activityIndex } from '../src/memory/textbook-activity-index.ts';
import { compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { guideQuestionBytes, matchesGuideQuestion } from '../src/memory/textbook-guide-parts.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { practiceSummary, gradingRows } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares, sampleGrading } from './_book-judge.ts';
import { squareRule, lessonGrades } from '../src/runtime/journal/book-grid-grade.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';

const id = '8-1', cell = '8-格1', extra = '8-长线', hit = '装一装';
const sheet: PackedPage = { page: 13, printed: 8, name: '8', kind: '正文', base: 'c'.repeat(64),
  zones: [{ id, kind: 'problem', label: '装一装', box: [20, 20, 950, 800], children: [
    { id: id + '.1', kind: 'figure', label: '水果', box: [30, 30, 910, 780], regions: [
      { id: cell, label: '每筐', kind: 'write', cell: 'blank', box: [110, 200, 190, 250] },
      { id: '8-记号', label: '摆放', kind: 'circle', box: [110, 50, 880, 150] },
    ] },
  ] }] };
const content = { source: { sha256: MATH_2B_SOURCE, bytes: 100, pages: 106 }, extractor: 20, revision: 5,
  layout: 'math', toc: [], lessons: [], pages: [sheet] };
const base = JSON.stringify({ v: 4, content, sha256: jsonDigest(content) });
const column: ExploreTool = { kind: 'divide', mode: 'column', total: 38, by: 5, item: 'berry' };
assert.equal(divisionResult({ ...column, mode: 'limit', total: 35 }), '6×5<35');
assert.equal(divisionResult({ ...column, total: 35 }), '35÷5=7');
assert.deepEqual(distribution({ ...column, mode: 'deal' }), { q: 7, used: 35, left: 3, groups: 5, size: 7 });
assert.deepEqual(distribution({ ...column, mode: 'pack' }), { q: 7, used: 35, left: 3, groups: 7, size: 5 });
function question(tool: ExploreTool) {
  const method = '整理条件', choices = tool.kind === 'clues';
  const keys = choices ? [['3', '5'], ['5', '3']] : [['7', '3']];
  return {
    page: 13, zone: id, anchor: guideAnchor(sheet, sheet.zones[0], true),
    activity: { layout: 'explore', heading: '装水果', badge: '1', pencil: 160, groups: [[cell, extra]],
      fields: [[0, 1]], sequence: [0], notes: ['8-记号'], keys: [keys], parts: [
        { tool, prompt: '试着装一装。', ...(choices && { joint: true }), lines: ['第一空_，第二空_。'],
          slots: [{ label: '第一空', as: 'digits', role: choices ? undefined : 'quotient' },
            { label: '第二空', as: 'digits', extra: true, role: choices ? undefined : 'remainder' }] },
      ] },
    prep: [{ method, goal: '说明分法', when: '装不下', needs: '数数', hint: '数一筐', stop: '停在一筐' }],
    teaching: { intent: '明确每份数', parts: [{ hit, focus: '先认出每一筐', facts: ['一筐是一个整体'], needs: '会分组',
      difficulty: '说清单位', misconception: '把筐数当作每筐的数量', evidence: '用手指出一筐',
      approaches: [{ name: method, method, when: '卡住', check: '会装一筐', hint: '圈出一筐', stop: '自己分剩下的' }] }] },
    feedback: { complete: '每筐都装好了。', retry: '看看每筐装得一样多吗？' },
    explanation: { nested: true, targets: { [hit]: [[30, 40, 920, 760]] }, methods: [{ id: method, name: method, steps: [
      { say: '先看每筐有多少。', hit, partSteps: 2, hintSteps: 1 }, { say: '再看还有多少。', write: [{ at: cell, text: keys[0][0] }] },
    ] }], follow: { v: 1, entries: [{ hit, kind: 'lesson', title: hit,
      frames: exploreSteps(tool).frames.map(f => ({ phase: f.phase, gesture: f.action?.gesture, ms: 0,
        speech: '看这一筐。', caption: '看一筐', demo: f.demo ? [choices ? '3×5=15' : '38÷5=7……3'] : undefined })) }] } },
  };
}
function compile(q: ReturnType<typeof question>) {
  const paper = q.activity.groups.length ? { v: 1, submit: { image: 'full', widths: q.activity.groups.map(() => 'wide'),
    roles: q.activity.groups.flat().map(() => 'digits') }, jointGroups: q.activity.parts.filter(p => p.slots.length).map(p => !!p.joint), rows: q.activity.groups.map(cells => ({
    cells, prompt: '装水果', lines: 1, blanks: cells.map(() => ({ label: '填写', kind: 'digits' })),
    sheet: { v: 1, id: 'sheet-collect', params: {} },
  })) } : undefined;
  const grading: IndependentGrading | undefined = paper && sampleGrading(q.activity.keys.flatMap(r => r[0]), q.activity.groups.flat());
  const slots = q.activity.parts.flatMap(p => p.slots);
  if (grading) {
    grading.hints.early = true;
    grading.hints.cells.forEach((cell, i) => { cell.note = slots[i].label; });
  }
  return addStage(compileGuideUnit(base, [{ name: id, text: JSON.stringify({ ...q, paper, grading }) }]).content).pages as ZonePage[];
}
const changed = question({ ...column, total: 37 });
assert.throws(() => compile(changed), /试商/);
changed.explanation.follow.entries[0].frames.at(-1)!.demo = ['37÷5=7……2'];
assert.throws(() => compile(changed), /题面与核对依据/);
changed.activity.keys[0][0][1] = '2';
assert.ok(compile(changed));
assert.throws(() => compile(question({ ...column, printedQuotient: 8 })), /预印的商/);
assert.throws(() => compile(question({ ...column, printedQuotient: 7 })), /预印的商/);
const printed = question({ ...column, printedQuotient: 7 });
printed.activity.parts[0].slots[0].role = 'product';
printed.activity.keys[0][0][0] = '35';
printed.explanation.methods[0].steps[1].write![0].text = '35';
assert.ok(compile(printed));
const difference: ColumnTool = { kind: 'column', op: 'subtract', left: 5002, right: 374 };
const through = columnFacts(difference);
assert.deepEqual(through.changes.filter(c => c.kind === 'borrow').map(c => c.top),
  [[2, 0, 10, 4], [2, 10, 9, 4], [12, 9, 9, 4]]);
assert.equal(through.changes.at(-1)!.written.slice().reverse().join(''), '4628');
assert.equal(columnValue(difference, 'stepCount'), '3');
assert.equal(columnValue(difference, 'tens'), '2');
assert.equal(columnValue(difference, 'equation'), '5002-374=4628');
assert.equal(columnValue(difference, 'tenThousands'), undefined);
assert.deepEqual(columnChecks(difference).map(c => columnResult(c.tool)), [5002, 374]);
const plus: ColumnTool = { kind: 'column', op: 'add', left: 9999, right: 1 };
assert.equal(columnFacts(plus).exchanges, 4);
assert.equal(columnChecks(plus)[0].tool.left, 1);
assert.ok(!validColumn({ ...plus, right: 2 }));
assert.ok(!validColumn({ ...difference, left: 300 }));
assert.ok(!validColumn({ ...difference, unit: 10 }));
assert.ok(!validColumn({ ...plus, left: 900, right: 2000, unit: 100 }));
assert.ok(!validColumn({ ...plus, left: 0, right: 100, unit: 100 }));
assert.ok(validColumn({ ...plus, left: 900, right: 600, unit: 100 }));
for (let n = 0; n <= 10000; n++) {
  const a = n ? (n * 4817 + 9) % (n + 1) : 0;
  for (const t of [{ ...plus, left: a, right: n - a }, { ...difference, left: n, right: a }]) {
    const { changes } = columnFacts(t);
    for (const c of changes) {
      if (c.kind === 'borrow') assert.equal(rodValue(c.top), t.left);
      if (c.kind === 'carry') assert.equal(c.carry[c.place + 1], 1);
      if (c.kind === 'write') assert.ok(c.digit >= 0 && c.digit < 10);
    }
    assert.equal(changes.at(-1)!.written.slice().reverse().join(''), String(columnResult(t)));
  }
}
const written = question(difference);
for (const slot of written.activity.parts[0].slots) slot.role = 'result';
written.activity.keys[0][0] = ['4628', '4628'];
written.explanation.methods[0].steps[1].write![0].text = '4628';
assert.throws(() => compile(written), /加减法/);
written.explanation.follow.entries[0].frames.at(-1)!.demo = [through.demo];
assert.ok(compile(written));
written.activity.keys[0][0][1] = '4728';
assert.throws(() => compile(written), /题面与核对依据/);
const pattern: ExploreTool = { kind: 'cycle', icon: 'bead', pattern: ['蓝', '红', '黄', '黄'], ordinal: 28 };
assert.deepEqual(cycleFacts(pattern), { length: 4, groups: 7, remainder: 0, place: 4, result: '黄', name: '黄', demo: '第28个→组内第4个→黄' });
assert.equal(cycleFacts({ ...pattern, ordinal: 29 }).place, 1);
const string = question(pattern);
string.activity.parts[0].slots[1].role = 'cycle';
string.explanation.follow.entries[0].frames.at(-1)!.demo = ['第28个→组内第4个→黄'];
assert.throws(() => compile(string), /核对依据/);
string.activity.keys[0][0][1] = '4';
assert.ok(compile(string));
pattern.ordinal++;
assert.throws(() => compile(string), /排列条件/);
assert.deepEqual(divisionFillings(['_', '_', '17', '15', '_']), [['5', '3', '2'], ['3', '5', '2']]);
assert.deepEqual(divisionFillings(['_', '_', '18', '15', '_']), [['3', '5', '3']]);
assert.deepEqual(inequalityDigits('891>8_1'), [...'012345678']);
assert.deepEqual(inequalityDigits('891>8_0'), [...'0123456789']);
assert.deepEqual(inequalityDigits('_013<3010'), ['1', '2']);
assert.deepEqual(inequalityDigits('_0>1_'), []);
assert.deepEqual(inequalityDigits('409<40_'), []);
const missing = question({ kind: 'clues', cards: ['积十五', '余二'] });
const part = missing.activity.parts[0];
Object.assign(part, { lines: undefined, divisionBlanks: ['_', '_', '17', '15', '2'] });
assert.ok(compile(missing));
missing.activity.keys[0].pop();
assert.throws(() => compile(missing), /列全/);
assert.deepEqual([0, 10, 11, 107, 110, 1001, 1010, 1050, 8000, 10000].map(readNumber),
  ['零', '十', '十一', '一百零七', '一百一十', '一千零一', '一千零一十', '一千零五十', '八千', '一万']);
for (let n = 0; n <= 10000; n++) assert.equal(abacusValue(abacusAt(n)), n);
const beads = abacusAt(0);
const fiveLower = shiftBeads(beads, 1, 'lower', 5);
const oneUpper = shiftBeads(beads, 1, 'upper', 1);
assert.equal(abacusValue(fiveLower), 50);
assert.equal(abacusValue(oneUpper), 50);
assert.equal(beadCount(fiveLower), 5);
assert.equal(beadCount(oneUpper), 1);
assert.equal(abacusValue(shiftBeads(fiveLower, 1, 'lower', 2, false)), 10);
assert.equal(abacusValue(shiftBeads(beads, 0, 'upper', 2)), 10);
assert.equal(abacusValue(shiftBeads(abacusAt(9999), 0, 'lower', 5)), 10000);
assert.equal(abacusValue(shiftBeads(abacusAt(9999), 1, 'lower', 5)), 9999);
assert.equal(abacusValue(beads), 0);
const abacus: AbacusTool = { kind: 'abacus', mode: 'build', amount: 6789, offset: 3 };
const onRod = question(abacus);
for (const slot of onRod.activity.parts[0].slots) slot.role = 'result';
onRod.activity.keys[0][0] = ['6789', '6789'];
onRod.explanation.methods[0].steps[1].write![0].text = '6789';
onRod.explanation.follow.entries[0].frames.at(-1)!.demo = [abacusFacts(abacus).demo];
const abacusPages = compile(onRod);
// 开场看题不算求助。只有题稿单独设了观察停点，才允许展示、请求或向老师引用这一句。
const promptPages = structuredClone(abacusPages);
const intro = promptPages[0].zones[0].explanation!;
assert.equal(guidePeek(intro, 0), undefined);
const introSteps = intro.methods[0].steps;
Object.assign(introSteps[0], { peekSteps: 1, hintSteps: 2, partSteps: 3 });
introSteps.splice(1, 0, { say: '接着找下一筐。' });
assert.equal(guidePeek(intro, 0), '先看每筐有多少。');
assert.equal(guidePeek(intro, 1), undefined);
assert.equal(guidePeek(intro, 2), undefined);
assert.equal(guidePeek(intro, 9), undefined);
withBookActivities(practiceSummary(promptPages, MATH_2B_SOURCE).activities, () => {
  const [part] = pageParts(id);
  const marks: string[] = [];
  const record = (cell: string) => marks.push(cell);
  pageHelp(part, { phase: 'prompt' }, record);
  assert.deepEqual(marks, []);
  pageHelp(part, { phase: 'peek' }, record);
  assert.deepEqual(marks, part.cells);
  const pos = BookPracticePositionSchema.parse({ base: '看题', revision: '0'.repeat(16), key: part.key,
    square: { cell: part.cells[0], phase: 'prompt' } });
  assert.match(squareContext(pos, promptPages)!.where, /试着装一装。.*未展开提示/);
  pos.square!.phase = 'peek';
  assert.equal(squareContext(pos, abacusPages), undefined);
  const progress = squareContext(pos, promptPages)!.where;
  assert.match(progress, /先看每筐有多少/);
  assert.doesNotMatch(progress, /接着找|还有多少|演示/);
  pos.square!.step = 0;
  assert.equal(squareContext(pos, promptPages), undefined);
  delete pos.square!.step;
  pos.square!.reviewStart = 0;
  assert.equal(squareContext(pos, promptPages), undefined);
});
withBookActivities(practiceSummary(abacusPages, MATH_2B_SOURCE).activities, () => {
  const [part] = pageParts(id);
  const last = followFrames(id, part.start, abacusPages[0].zones[0].explanation!.follow).at(-1)!;
  assert.equal(last.step, 9);
  const pos = BookPracticePositionSchema.parse({ base: '算盘', revision: '0'.repeat(16), key: part.key,
    square: { cell: part.cells[0], phase: last.phase, step: last.step } });
  assert.ok(squareContext(pos, abacusPages));
  pos.square!.step = 10;
  assert.equal(squareContext(pos, abacusPages), undefined);
  pos.square!.step = 64;
  assert.ok(!BookPracticePositionSchema.safeParse(pos).success);
});
onRod.activity.parts[0].tool = { ...abacus, amount: 8769 };
assert.throws(() => compile(onRod), /算盘上的数/);
const cards: RankTool = { kind: 'rank', mode: 'ascending', numbers: [3050, 3500, 3049, 3005] };
assert.deepEqual(rankFacts(cards).order, [3, 2, 0, 1]);
assert.equal(rankFacts({ ...cards, mode: 'descending' }).demo, '3500＞3050＞3049＞3005');
assert.ok(!validRank({ ...cards, numbers: [372, 372] }));
assert.ok(!validRank({ ...cards, mode: 'compare' }));
for (const [a, b, place, sign] of [[348, 1042, 3, '<'], [2816, 2459, 2, '>'], [3049, 3050, 1, '<'], [0, 0, -1, '=']] as const) {
  const pair = rankFacts({ kind: 'rank', mode: 'compare', numbers: [a, b] });
  assert.equal(pair.place, place);
  assert.equal(pair.sign, sign);
}
const pair: RankTool = { kind: 'rank', mode: 'ascending', numbers: [37, 13] };
const sortCards = question(pair);
for (const [i, slot] of sortCards.activity.parts[0].slots.entries()) Object.assign(slot, { role: 'rank', index: i });
sortCards.activity.keys[0][0] = ['13', '37'];
sortCards.explanation.methods[0].steps[1].write![0].text = '13';
sortCards.explanation.follow.entries[0].frames.at(-1)!.demo = [rankFacts(pair).demo];
assert.ok(compile(sortCards));
sortCards.activity.parts[0].tool = { ...pair, mode: 'descending' };
assert.throws(() => compile(sortCards), /排序/);
sortCards.explanation.follow.entries[0].frames.at(-1)!.demo = ['37＞13'];
assert.throws(() => compile(sortCards), /题面与核对依据/);
const axis: AxisTool = { kind: 'axis', mode: 'mark', left: 280, right: 290, value: 285 };
assert.equal(axisFacts(axis).demo, '280＋5＝285');
assert.equal(axisFacts({ ...axis, value: 288 }).demo, '290－2＝288');
assert.equal(axisFacts({ ...axis, left: 3000, right: 4000, value: 3600 }).count, 4);
assert.equal(axisFacts({ kind: 'axis', mode: 'unit', left: 0, right: 1000 }).result, 100);
const precise: AxisTool = { ...axis, left: 6900, right: 7000, value: 6988 };
assert.ok(!validAxis(precise));
assert.equal(axisFacts({ ...precise, mode: 'near' }).tick, 8.8);
assert.equal(axisFacts({ ...precise, mode: 'near' }).result, 7000);
assert.ok(!validAxis({ ...axis, mode: 'near' }));
assert.ok(!validAxis({ ...axis, right: 280 }));
for (let i = 0; i <= 10; i++) assert.equal(axisTick(axisX(i)), i);
assert.equal(axisTick(-1), 0);
assert.equal(axisTick(830), 10);
const small = question(axis);
for (const slot of small.activity.parts[0].slots) slot.role = 'result';
small.activity.keys[0][0] = ['285', '285'];
small.explanation.methods[0].steps[1].write![0].text = '285';
small.explanation.follow.entries[0].frames.at(-1)!.demo = [axisFacts(axis).demo];
assert.ok(compile(small));
small.activity.parts[0].tool = { ...axis, value: 288 };
assert.throws(() => compile(small), /数线范围/);

const trade: PlaceTool = { kind: 'place', mode: 'exchange', from: 9999, by: 1 };
assert.deepEqual(placeFacts(trade).trades, [
  [10, 9, 9, 9, 0], [0, 10, 9, 9, 0], [0, 0, 10, 9, 0], [0, 0, 0, 10, 0], [0, 0, 0, 0, 1],
]);
for (const by of [1, 10, 100, 1000] as const) {
  for (let from = by * 9; from + by <= 10000; from += by * 10) {
    const t = { ...trade, from, by };
    const { trades, end } = placeFacts(t);
    assert.ok(validPlace(t));
    assert.ok(trades.every(rods => rodValue(rods) === end));
    assert.ok(trades.at(-1)!.every(n => n >= 0 && n < 10));
  }
}
assert.ok(!validPlace({ ...trade, from: 9998 }));
// 枚举两、三、四档上所有规范拨法，按珠数分组，独立核验两端和留空的高位。
for (const rods of [2, 3, 4]) {
  const possible = new Map<number, number[]>();
  for (let n = 1; n < 10 ** rods; n++) {
    const beads = [...String(n)].reduce((total, d) => total + Number(d), 0);
    if (!possible.has(beads)) possible.set(beads, []);
    possible.get(beads)!.push(n);
  }
  for (const [beads, numbers] of possible) for (const seek of ['smallest', 'largest'] as const) {
    const limit = { beads, rods, seek };
    const from = seek === 'smallest' ? numbers[0] : numbers.at(-1)!;
    const t: PlaceTool = { kind: 'place', mode: 'build', from, limit };
    assert.equal(extremeValue(limit), from);
    assert.ok(validPlace(t));
    assert.equal(placeFacts(t).origin.length, rods);
    assert.ok(!validPlace({ ...t, from: from - 1 }));
    assert.ok(!validPlace({ ...t, mode: 'read' }));
  }
  assert.equal(extremeValue({ rods, beads: rods * 9 + 1, seek: 'largest' }), undefined);
}
assert.ok(!validPlace({ ...trade, from: 9999, by: 100 }));
assert.deepEqual(placeFacts({ ...trade, mode: 'count', from: 1010, times: 3, by: -10 }).counts, [1000, 990, 980]);
assert.equal(placeValue({ ...trade, mode: 'count', from: 199, times: 4 }, 'term', 2), '202');
assert.equal(placeValue({ kind: 'place', mode: 'build', from: 704 }, 'hundredPart'), '700');
const count: PlaceTool = { kind: 'place', mode: 'count', from: 4089, by: 1, times: 2 };
assert.equal(countingStart(count, '4090 的前一个数和后一个数分别是多少？'), 4090);
assert.equal(countingStart(count, '数到14089。'), 0);
assert.equal(countingStart(count, '补数。', ['_、4090、_']), 0);
assert.equal(countingStart(count, '补数。', ['4089、_、_']), 4089);
assert.equal(countingStart({ ...count, from: 999 }, '从九百九十九往后数一个。'), 999);
assert.equal(countingStart({ ...count, from: 0 }, '几个一百是1000？'), 0);
const counter: PlaceTool = { kind: 'place', mode: 'read', from: 703 };
// 9 999 再添一，四次交换都要手动完成，不能跨档，也不能用交换省去限额题的珠子。
let free = changeRod([9, 9, 9, 9, 0], 0, 'add');
assert.deepEqual(free, [10, 9, 9, 9, 0]);
for (let i = 0; i < 4; i++) {
  assert.equal(free[i], 10);
  assert.equal(changeRod(free, i, 'add'), free);
  assert.equal(changeRod(free, i + 1, 'trade'), free);
  assert.equal(rodValue(free), 10000);
  free = changeRod(free, i, 'trade');
}
assert.deepEqual(free, [0, 0, 0, 0, 1]);
assert.equal(changeRod(free, 1, 'add'), free);
assert.deepEqual(changeRod(free, 4, 'remove'), [0, 0, 0, 0, 0]);
const nine = [0, 0, 0, 9];
assert.equal(changeRod(nine, 3, 'add', 10), nine);
assert.equal(changeRod(nine, 0, 'remove', 10), nine);
const ten = changeRod(nine, 2, 'add', 10);
assert.equal(changeRod(ten, 1, 'add', 10), ten);
assert.equal(rodValue(ten), 9100);
assert.equal(rodValue(changeRod([9, 0, 0, 0], 1, 'add', 10)), 19);
const showNumber = question(counter);
const numberSlots = showNumber.activity.parts[0].slots;
numberSlots[0].role = 'hundreds';
numberSlots[1].role = 'ones';
showNumber.explanation.follow.entries[0].frames.at(-1)!.demo = [placeFacts(counter).demo];
assert.ok(compile(showNumber));
showNumber.activity.parts[0].tool = { ...counter, from: 708 };
assert.throws(() => compile(showNumber), /数位/);
showNumber.explanation.follow.entries[0].frames.at(-1)!.demo = [placeFacts({ ...counter, from: 708 }).demo];
assert.throws(() => compile(showNumber), /题面与核对依据/);
showNumber.activity.keys[0][0][1] = '8';
assert.ok(compile(showNumber));
const advance: PlaceTool = { kind: 'place', mode: 'count', from: 693, by: 10, times: 2 };
const sayNumbers = question(advance);
sayNumbers.activity.parts[0].slots[0].role = 'hundreds';
sayNumbers.activity.parts[0].slots[1].role = 'ones';
const speech = sayNumbers.explanation.follow.entries[0].frames;
speech.at(-1)!.demo = [placeFacts(advance).demo];
Object.assign(speech[1], { counts: ['七百零三', '七百一十三'] });
assert.ok(compile(sayNumbers));
Object.assign(speech[1], { counts: ['七百零四', '七百一十三'] });
assert.throws(() => compile(sayNumbers), /数数配音/);

const clock: ExploreTool = { kind: 'clock', mode: 'read', hour: 11, minute: 59 };
const read = question(clock);
const answer = read.activity.keys[0][0];
answer[0] = '11';
answer[1] = '59';
read.activity.parts[0].slots[0].role = 'hour';
read.activity.parts[0].slots[1].role = 'minute';
read.explanation.methods[0].steps[1].write![0].text = '11';
const board = read.explanation.follow.entries[0].frames.at(-1)!;
board.demo = ['11:59　11时59分'];
assert.ok(compile(read));
clock.minute++;
assert.throws(() => compile(read));
clock.hour = 12;
clock.minute = 0;
assert.throws(() => compile(read), /钟面/);
board.demo = ['12:00　12时整'];
assert.throws(() => compile(read), /核对依据/);
answer[0] = read.explanation.methods[0].steps[1].write![0].text = '12';
answer[1] = '0';
assert.ok(compile(read));
assert.deepEqual(clockTime(-1), { hour: 11, minute: 59, second: 59 });
assert.equal(timeLabel(3600 * 23 + 59 * 60 + 60), '12:00');
assert.ok(Math.abs(turnDelta(.49, -.49) - .02) < .00001);
assert.ok(Math.abs(turnDelta(-.49, .49) + .02) < .00001);
assert.equal(clockFacts({ ...clock, mode: 'span', hour: 11, minute: 58, minutes: 7 }).demo, '11:58→12:05　经过7分');
// 上午九点半到下午两点半，每次停在完整的一小时。分针题按五分钟一大格，不能停在半分钟上。
for (const [minutes, stop, label, duration] of [
  [300, 180, '12:30', '3 小时'], [25, 15, '9:45', '15 分'], [45, 25, '9:55', '25 分'],
  [15, 10, '9:40', '10 分'], [20, 10, '9:40', '10 分'], [7, 4, '9:34', '4 分'],
  [1, .5, '9:30:30', '30 秒'],
] as const) {
  const span: ClockTool = { kind: 'clock', mode: 'span', hour: 9, minute: 30, minutes };
  const { start, elapsed } = clockFacts(span);
  const { xs, split } = clockTrack(span);
  assert.equal(timeLabel(start + split * elapsed, minutes === 1), label);
  assert.equal(clockDuration(span, split * elapsed), duration);
  assert.equal(xs[1], 442 + 294 * (stop / minutes));
  const { frames } = exploreSteps(span);
  assert.deepEqual(frames[1].action, { gesture: 'drag', from: [442, 239], to: [xs[1], 239] });
  assert.deepEqual(frames[2].action, { gesture: 'drag', from: [xs[1], 239], to: [736, 239] });
}
assert.equal(clockDuration({ ...clock, mode: 'span', minutes: 25 }, 12.5 * 60), '12 分');
assert.equal(clockDuration({ ...clock, mode: 'span', minutes: 300 }, 5 * 3600), '5 小时');
for (const [mode, elapsed] of [['hour', 43200], ['minute', 3600], ['second', 60]] as const)
  assert.equal(clockFacts({ ...clock, mode }).elapsed, elapsed);
// 同一组数据轮流问一份、份数和总量。改一条后，教学示范和答案都要随之改变。
const line: RatioTool = { kind: 'ratio', ask: 'total', known: [7, 4], names: ['玫瑰', '百合'], unit: '朵' };
assert.equal(ratioFacts(line).demo, '7×4=28');
assert.equal(ratioFacts({ ...line, extra: 2 }).result, 30);
assert.equal(ratioFacts({ ...line, ask: 'factor', known: [28, 7] }).result, 4);
assert.equal(ratioFacts({ ...line, ask: 'one', known: [28, 4] }).result, 7);
assert.equal(ratioFacts({ ...line, ask: 'difference', known: [28, 11] }).result, 17);
assert.equal(validRatio({ ...line, ask: 'one', known: [28, 3] }), false);
assert.equal(validRatio({ ...line, ask: 'factor', known: [28, 3] }), false);
assert.equal(validRatio({ ...line, dots: ['red', 'green'] }), false);
const flowersRatio = question(line);
const slots = flowersRatio.activity.parts[0].slots;
slots[0].role = 'unitSize';
slots[1].role = 'total';
assert.throws(() => compile(flowersRatio), /倍数或相差数/);
flowersRatio.explanation.follow.entries[0].frames.at(-1)!.demo = ['7×4=28'];
assert.throws(() => compile(flowersRatio), /题面与核对依据/);
flowersRatio.activity.keys[0][0][1] = '28';
assert.ok(compile(flowersRatio));
// 计时只跟实际经过的时长走。估计还没按停的时候，哪怕超过目标也要继续。
assert.deepEqual(measuredTime(16, 60021, 60), { elapsed: 60000, done: true });
assert.deepEqual(measuredTime(16, 60015, 60), { elapsed: 59999, done: false });
assert.deepEqual(measuredTime(16, 31301, 30, true), { elapsed: 31285, done: false });
assert.equal(decodeOral(encodeOral(showSeconds(31285))), '31.3 秒');
const work = { pages: ['记录', '再试'], seconds: 30 as const, blind: true as const };
const panels = workCells(13, id, 0, work);
assert.equal(new Set([...panels, ...workCells(13, id, 1, work)].flatMap(c => [c.drawing, c.timer])).size, 8);
const notebook = question(column);
Object.assign(notebook.activity.parts[0], { work });
const withWork = practiceSummary(compile(notebook), MATH_2B_SOURCE).activities![id];
assert.deepEqual(paperNotes(id, withWork).slice(0, 4), panels.flatMap(c => [c.drawing, c.timer]));
assert.deepEqual(withWork.groups, [[cell, extra]]);
Object.assign(notebook.activity.parts[0], { work: { ...work, seconds: undefined } });
assert.throws(() => compile(notebook), /指定目标秒数/);
assert.deepEqual(colorRow(4, '0102'), [0, 1, 0, 2]);
assert.deepEqual(colorRow(4, '012'), [0, 0, 0, 0]);
assert.deepEqual(colorRow(4, '0321'), [0, 0, 0, 0]);
// 有程序的观察题按实际脚本区分笔迹和局面，首屏只带摘要与入口，不带程序和录音。
const authored = question({ kind: 'clues', cards: ['观察', '说说看'] });
const source = '() => ({})', mp3 = 'SUQz' + 'A'.repeat(128);
const program = { v: 1 as const, id: createHash('sha256').update(source).digest('hex').slice(0, 16),
  label: '一起玩', bundle: { source, clips: [{ id: 'start', text: '看这一筐。', mp3 }] } };
const gameWork = { pages: ['我的记录'], program };
assert.notEqual(workCells(13, id, 0, gameWork)[0].play, workCells(13, id, 1, gameWork)[0].play);
assert.ok(!workCells(13, id, 0, { pages: ['我的记录'] })[0].play);
for (const play of ['cards', 'spinner'])
  assert.equal(exploreMaterial.parts.element.shape.work.safeParse({ pages: ['我的记录'], play }).success, false);
Object.assign(authored, { feedback: undefined });
Object.assign(authored.activity, { groups: [], fields: [[]], notes: [cell, '8-记号'], keys: undefined, pencil: undefined,
  anchor: [40, 80] });
Object.assign(authored.activity.parts[0], { work: gameWork, slots: [], lines: undefined, joint: undefined });
Object.assign(authored.explanation.methods[0].steps[1], { write: undefined });
// 同一份作品用稳定页名。题号、进入的小问、页标题或顺序变化时，已经画好的内容须跟着纸张走。
const shared = structuredClone(authored);
const project = { id: 'story', title: '故事画', owner: 13, sheets: ['cover', 'first'], open: 'cover' };
const album = { pages: ['题目', '第一幅'], project };
Object.assign(shared.activity.parts[0], { work: album });
const secondSheet = { ...album, project: { ...project, open: 'first' } };
assert.deepEqual(workCells(13, '8-1', 0, album), workCells(14, '9-2.1', 1, secondSheet));
assert.equal(workCells(13, id, 0, album)[0].drawing, workCells(15, '10-1', 0, {
  pages: ['第一幅', '新的题名'], project: { ...project, sheets: ['first', 'cover'] },
})[1].drawing);
assert.ok(compile(shared));
for (const wrong of [{ ...project, open: 'missing' }, { ...project, sheets: ['cover', 'cover'] },
  { ...project, sheets: ['cover'] }]) {
  Object.assign(shared.activity.parts[0], { work: { ...album, project: wrong } });
  assert.throws(() => compile(shared), /作品册/);
}
Object.assign(shared.activity.parts[0], { work: { ...album, seconds: 30 } });
assert.throws(() => compile(shared), /共享作品/);
Object.assign(shared.activity.parts[0], { work: album });
const drawings = compileGuideUnit(base, [{ name: id, text: JSON.stringify(shared) }]).content;
drawings.lessons.push({ title: '故事画', kind: 'garden', unit: null, no: null, from: 8, to: 8, pages: [13, 13] });
assert.ok(activityIndex(drawings, false));
const another = structuredClone(drawings.pages[0].zones[0]);
another.id = '8-2';
const otherPlan = another.teacher!.activity!;
assert.equal(otherPlan.layout, 'explore');
const otherWork = otherPlan.parts[0].work!;
otherWork.project!.open = 'first';
otherPlan.notes = [];
another.children = [];
drawings.pages[0].zones.push(another);
assert.ok(activityIndex(drawings, false));
otherWork.pages[1] = '不同作品';
assert.throws(() => activityIndex(drawings, false), /同一作品册/);
otherWork.project!.owner = 12;
assert.throws(() => activityIndex(drawings, false), /本单元的首页/);
// 同题有跟学教具和独立项目时，程序入口从签名清单来。既不能信任本机入口，也不能把它略去不比。
{
  const original = compile(authored)[0].zones[0];
  const activity = original.teacher!.activity;
  assert.equal(activity?.layout, 'explore');
  const work = activity.parts[0].work!;
  delete work.program;
  const ref = {
    unit: 'fruit', page: sheet.page, zone: id, label: program.label,
    sha256: createHash('sha256').update(source).digest('hex'), bytes: source.length, clips: [],
    questionSha256: createHash('sha256').update(guideQuestionBytes(MATH_2B_SOURCE, sheet, original)).digest('hex'),
  };
  const matches = () => matchesGuideQuestion(MATH_2B_SOURCE, sheet, original, installed, ref);
  const installed = structuredClone(original);
  const plan = installed.teacher!.activity;
  assert.equal(plan?.layout, 'explore');
  const local = plan.parts[0].work!;
  assert.ok(!matches(), '已绑定的入口不能缺失');
  const entry = { v: 1 as const, id: program.id, label: program.label };
  for (const forged of [{ ...entry, id: 'f'.repeat(16) }, { ...entry, label: '别的项目' }, program]) {
    local.program = forged;
    assert.ok(!matches(), '伪造编号、标签或夹带脚本均应拒绝');
  }
  local.program = entry;
  assert.ok(matches());
  assert.equal(work.program, undefined, '核对后仍保留无脚本的签名原稿');
  assert.ok(!matchesGuideQuestion(MATH_2B_SOURCE, sheet, original, installed), '原稿未绑定时不能自行添加项目');
  local.pages[0] = '不同的记录页';
  assert.ok(!matches());
}
const summary = practiceSummary(compile(authored), MATH_2B_SOURCE).activities![id];
assert.equal(summary.layout, 'explore');
assert.deepEqual(summary.parts[0].work?.program, { v: 1, id: program.id, label: '一起玩' });
assert.ok(!JSON.stringify(summary).includes(mp3));
const first = workCells(13, id, 0, gameWork)[0];
const updated = workCells(13, id, 0, { ...gameWork, program: { ...program, id: 'f'.repeat(16) } })[0];
assert.notEqual(first.play, updated.play);
assert.notEqual(first.drawing, updated.drawing);
program.bundle.source += ' + 1';
assert.throws(() => compile(authored), /程序版本/);
program.bundle.source = source;
program.bundle.clips[0].text = '另一句';
assert.throws(() => compile(authored), /跟学录音/);
program.bundle.clips[0].mp3 = 'https://example.invalid/voice.mp3';
assert.throws(() => compile(authored), /mp3/);

const frame = { state: '1', shapes: [{ kind: 'circle', cx: 20, cy: 50, r: 10, fill: '#103253' }],
  cue: 'start', message: '请观察', buttons: [{ id: 'next', label: '再试' }] };
assert.ok(ProgramFrameSchema.safeParse(frame).success);
for (const invalid of [{ state: 'a'.repeat(121) }, { buttons: [...frame.buttons, ...frame.buttons] },
  { shapes: Array(101).fill(frame.shapes[0]) }, { shapes: [{ ...frame.shapes[0], onclick: 'go' }] },
  { shapes: [{ ...frame.shapes[0], fill: 'url(file)' }] }, { shapes: [{ kind: 'foreignObject' }] }])
  assert.ok(!ProgramFrameSchema.safeParse({ ...frame, ...invalid }).success);

const sketch = question(column);
const colorWork = { pages: ['涂色'], paint: { count: 5, cell: '8-记号', centers: [180, 740, 120] } };
Object.assign(sketch.activity.parts[0], { work: colorWork });
assert.throws(() => compile(sketch), /原图绘图区/);
colorWork.paint.cell = cell;
assert.throws(() => compile(sketch), /独占/);
Object.assign(sketch.activity.parts[0], { work: { pages: ['画图'], background: ['题图', 30, 55, 800, 51] } });
assert.throws(() => compile(sketch), /底图范围/);
const flowers = question(column);
Object.assign(flowers.activity, { flowers: true });
assert.throws(() => compile(flowers), /自评/);
const bad = question(column);
bad.activity.parts[0].lines = ['第一空_。'];
assert.throws(() => compile(bad), /留白/);
const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
  kind: 'book', id: '数学.pdf#13', src: '数学.pdf', title: '装一装', layout: 'math', pages: [13],
  cut: 0, pick: false, notebook: { source: MATH_2B_SOURCE, tops: [0] },
} } }));
assert.ok(page?.kind === 'book');
const root = await mkdtemp(join(tmpdir(), 'cotutor-explore-'));
try {
  const pair = { quotient: 6, remainder: 6 };
  const open = question({ kind: 'clues', cards: ['余数', '除数'] });
  Object.assign(open.activity.parts[0], { divisionPair: pair, lines: ['_ ÷ _ ＝ 6 …… 6'] });
  open.activity.keys[0] = [['48', '7']];
  open.explanation.methods[0].steps[1].write![0].text = '48';
  const sample = compile(open);
  assert.ok(matchesDivisionPair(pair, ['54', undefined]));
  assert.ok(matchesDivisionPair(pair, [undefined, '10']));
  assert.ok(matchesDivisionPair(pair, ['600000000000000006', '100000000000000000']));
  for (const row of [['42', '6'], ['48', '8'], ['42', undefined], [undefined, '3'], ['66', '10.0'],
    ['600000000000000007', '100000000000000000'], ['66', '010'], ['+66', '10'], [undefined, undefined]])
    assert.equal(matchesDivisionPair(pair, row), false);
  open.activity.keys[0][0][1] = '8';
  assert.throws(() => compile(open), /被除数、除数/);
  open.activity.keys[0][0][1] = '7';
  delete open.activity.parts[0].joint;
  assert.throws(() => compile(open), /被除数、除数/);
  await withBookActivities(practiceSummary(sample, MATH_2B_SOURCE).activities, async () => {
    const rule = squareRule(sample[0], id)!;
    const items = pageParts(id)[0].cells.map(cell => ({ cell, strokes: [[[33, 44], [290, 420]]] as [number, number][][] }));
    await updateSheet(root, MATH_2B_SOURCE, 13, s => { for (const item of items) s.cells[item.cell] = item.strokes; return true; });
    const paper = { image: { data: Buffer.from('模拟'), mime: 'image/jpeg' as const },
      fields: items.map(({ cell }, i) => ({ cell, box: [100 + i * 200, 100, 200 + i * 200, 200] as [number, number, number, number] })) };
    const check = (text: string) => gradeSquares(root, page, '模拟', async () => ({ ok: true, text, ms: 1 }), items, rule, undefined, undefined, paper);
    for (const reply of ['42\n6', '48\n8', '72\n10']) assert.equal((await check(reply)).verdict, 'retry');
    // 第二组并未写进题稿，也可以交。擦去一格，两格一起失去批改凭据。
    assert.equal((await check('66\n10')).medal, true);
    await updateSheet(root, MATH_2B_SOURCE, 13, s => { delete s.cells[items[1].cell]; return true; });
    assert.deepEqual((await lessonGrades(root, sample))[id].passed, []);
  }, MATH_2B_SOURCE);
  const box = question({ kind: 'clues', cards: ['比较百位', '试试边界'] });
  Object.assign(box.activity.parts[0], { inequality: '723>7_3' });
  box.activity.parts[0].slots[1].as = 'fact';
  box.activity.keys[0] = [['0', '0、1'], ['1', '0、1']];
  box.explanation.methods[0].steps[1].write![0].text = '0';
  const eqZones = compile(box);
  await withBookActivities(practiceSummary(eqZones, MATH_2B_SOURCE).activities, async () => {
    const rule = squareRule(eqZones[0], id)!;
    const items = pageParts(id)[0].cells.map(cell => ({ cell, strokes: [[[70, 90], [290, 420]]] as [number, number][][] }));
    await updateSheet(root, MATH_2B_SOURCE, 13, s => { for (const item of items) s.cells[item.cell] = item.strokes; return true; });
    const paper = { image: { data: Buffer.from('模拟'), mime: 'image/jpeg' as const },
      fields: items.map(({ cell }, i) => ({ cell, box: [100 + i * 200, 100, 200 + i * 200, 200] as [number, number, number, number] })) };
    const check = (text: string) => gradeSquares(root, page, '模拟', async () => ({ ok: true, text, ms: 1 }), items, rule, undefined, undefined, paper);
    for (const reply of ['1\n0', '1\n0、0', '2\n0、1']) assert.equal((await check(reply)).verdict, 'retry');
    assert.equal((await check('1\n１，0')).medal, true);
  }, MATH_2B_SOURCE);
  box.activity.keys[0].pop();
  assert.throws(() => compile(box), /方框题须列全/);
  for (const tool of [column, { kind: 'clues' as const, cards: ['3', '5'] }]) {
    const choice = tool.kind === 'clues';
    const zones = compile(question(tool));
    const { activities } = practiceSummary(zones, MATH_2B_SOURCE);
    const kid = zonesKidPage(zones[0]);
    assert.doesNotMatch(JSON.stringify({ kid, activities }), /"keys":|teacher|一筐是一个整体|feedback/);
    await withBookActivities(activities, async () => {
      assert.equal(practicePage(bookGuideAreas(kid)).length, 1);
      const [part] = pageParts(id);
      assert.deepEqual(part.cells, ['13.' + cell, '13.' + extra]);
      assert.equal(gradingRows(id).length, choice ? 1 : 2);
      const frames = followFrames(id, 0, kid.zones[0].explanation!.follow);
      assert.equal(frames.length, choice ? 3 : 5);
      const ctx = squareContext({ base: '装水果', revision: '0'.repeat(16), key: part.key,
        square: { cell: part.cells[1], phase: 'write' } }, zones);
      assert.match(ctx!.where, /第二空/);
      const rule = squareRule(zones[0], id)!;
      const items = part.cells.map(cell => ({ cell, strokes: [[[100, 200], [300, 500]]] as [number, number][][] }));
      const paper = { image: { data: Buffer.from('模拟'), mime: 'image/jpeg' as const },
        fields: items.map(({ cell }, i) => ({ cell, box: [100 + i * 200, 100, 200 + i * 200, 200] as [number, number, number, number] })) };
      await updateSheet(root, MATH_2B_SOURCE, 13, s => { for (const item of items) s.cells[item.cell] = item.strokes; return true; });
      const check = (text: string) => gradeSquares(root, page, '模拟', async () => ({ ok: true, text, ms: 1 }), items, rule, undefined, undefined, paper);
      const trial = await check(choice ? '3\n3' : '8\n3');
      assert.equal(trial.verdict, 'retry');
      assert.deepEqual(trial.passed, choice ? [] : [part.cells[1]]);
      assert.equal((await check(choice ? '5\n3' : '7')).medal, true);
      await updateSheet(root, MATH_2B_SOURCE, 13, s => { delete s.cells[part.cells[0]]; return true; });
      const restored = await lessonGrades(root, zones);
      assert.deepEqual(restored[id].passed, choice ? [] : [part.cells[1]]);
    }, MATH_2B_SOURCE);
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
