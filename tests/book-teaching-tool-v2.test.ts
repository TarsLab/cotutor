/**
 * 同一份脱式题换随书画面，逐格揭晓、原笔解码和批改凭据应保持不变。
 * 拿相同旧画法的两问混排，确认一问取回来的图不会盖到另一问上。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { checkedActivityIndex } from '../src/memory/textbook-activity-index.ts';
import { toolIndex, toolScripts } from '../src/memory/textbook-guide-tools.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { gradeMathBlank } from '../src/runtime/journal/book-math-lesson-grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { lessonDrawing } from '../src/schema/book-lesson-steps.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { TEACHING_TOOL_V2_MIN_VERSION } from '../src/schema/book-teaching-tool.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';
import samples from './fixtures/math-drawings.json' with { type: 'json' };

// 新教具直接用通用小问，不依赖任何已知图名。带答格的第二问与只跟学的第三问共用脚本。
{
  const q = structuredClone(source), s = structuredClone(stage);
  const id = 'first-appearance', rows = s.questions[0].entries;
  for (const i of [1, 2]) {
    const tool = q.activity.parts[i].tool;
    Object.assign(tool.ref!, { id, api: 2 });
    rows[i].picture.tool = structuredClone(tool);
  }
  const pack = compile(q, s);
  assert.equal(checkGuideRelease(pack), TEACHING_TOOL_V2_MIN_VERSION);
  assert.throws(() => checkGuideRelease(pack, '0.6.16'), /低估/);
  assert.deepEqual(toolScripts(pack), [{ id, api: 2 }]);
  const script = { id, api: 2 as const, sha256: 'e'.repeat(64), bytes: 100 };
  const index = toolIndex('synthetic', pack, [script])!;
  const { bindings } = JSON.parse(index.toString());
  assert.equal(bindings.length, 2);
  for (const [i, start] of [2, 4].entries()) {
    const row = bindings[i];
    assert.deepEqual([row.zone, row.start, row.id, row.api, row.slot, row.script], [zone, start, id, 2, 'frame', script.sha256]);
    assert.deepEqual(row.modes, i === 0 ? ['guide', 'paper'] : ['guide']);
  }
  assert.throws(() => toolIndex('synthetic', pack, [{ ...script, api: 1 }]), /缺失/);
  const part = q.activity.parts[1];
  part.blanks[1].kind = 'expression';
  assert.throws(() => compile(q, s), /单选和手写数字/);
  part.blanks[1].kind = 'digits';
  part.tool.ref!.modes = rows[1].picture.tool.ref!.modes = ['guide'];
  assert.throws(() => compile(q, s), /有答格/);
}

const ref = { id: 'custom-board', api: 2, modes: ['guide'], slot: 'board', params: { lines: 2 }, stateVersion: 1 };
const q = structuredClone(source), s = structuredClone(stage);
const parts = q.activity.parts, entries = s.questions[0].entries, follow = q.explanation.follow.entries;
const cells = ['7.中间式', '7.得数'];
const tool = { kind: 'order', expression: '2+3×4' };
Object.assign(parts[1], { tool, blanks: [{ kind: 'expression', label: '第一步' }, { kind: 'digits', label: '得数' }] });
q.activity.groups = [['中间式', '得数']];
q.activity.keys = [['2+12'], ['14']];
follow[1].frames = structuredClone(follow[0].frames);
Object.assign(follow[1].frames[2], { demo: ['2+3×4=14'] });
Object.assign(entries[1].picture, { tool });
entries[1].beats = structuredClone(entries[0].beats);
entries[1].beats[1].revealed = cells.slice(0, 1);
entries[1].beats[2].revealed = cells;

function attach(i: number, instrument = ref) {
  Object.assign(parts[i], { instrument });
  Object.assign(entries[i].picture, { instrument: structuredClone(instrument) });
}
function exercise(pack: ReturnType<typeof compile>) {
  const pages = pack.content.pages as ZonePage[];
  const summary = practiceSummary(pages, sha256);
  assert.doesNotMatch(JSON.stringify(summary), /"keys"|"answers"|"teacher"|"demo"|"speech"|"drawings"/);
  return withBookActivities(summary.activities, () => {
    const rule = squareRule(pages[0], zone)!;
    const plan = mathLessonPlan(zone)!;
    const { start, cells: ids } = pageParts(zone)[1];
    assert.deepEqual(ids, cells);
    assert.equal(!!lessonDrawing(zone, start), !plan.parts[1].instrument);
    const script = pages[0].zones[0].explanation!.follow!;
    const frames = followFrames(zone, start, script);
    const read = (value: string) => gradeMathBlank(plan, cells[0], value, rule.answers.get(cells[0])!);
    assert.equal(read('2 + 12'), 'correct');
    assert.equal(read('14'), 'retry', '得数相同也不能跳过中间式');
    return { rule, frames };
  }, sha256);
}

const previousStage = { ...s, drawings: { ...s.drawings, order: samples.order } };
const previous = compile(q, previousStage);
const before = exercise(previous);
assert.ok(before.frames[0].drawing);
attach(1);
const updated = compile(q, s);
assert.equal(checkGuideRelease(updated), TEACHING_TOOL_V2_MIN_VERSION);
assert.throws(() => checkGuideRelease(updated, '0.6.16'), /低估/);
const after = exercise(updated);
assert.deepEqual(after.rule, before.rule);
assert.equal(after.frames[0].drawing, undefined);
assert.deepEqual(after.frames[0].picture, entries[1].picture);
assert.deepEqual(after.frames.map(f => f.action), before.frames.map(f => f.action));
attach(1, { ...ref, modes: ['guide', 'paper'] });
assert.deepEqual(exercise(compile(q, s)).rule, before.rule);

// 安装还须拒绝直接篡改成品。旧画法、错误参数、跳步和提前揭晓都不能随教具换入。
function reject(change: (item: typeof entries[number]) => void) {
  const file = structuredClone(s);
  change(file.questions[0].entries[1]);
  assert.throws(() => compile(q, file));
}
reject(row => { Reflect.deleteProperty(row.picture, 'instrument'); });
reject(row => { Object.assign(row.picture, { instrument: { ...ref, id: 'other' } }); });
reject(row => { row.beats[1].revealed = cells; });
reject(row => { row.beats[1].step = 2; });
reject(row => { row.beats[1].action!.gesture = 'drag'; });
const bad = structuredClone(updated.content);
bad.pages[0].zones[0].explanation!.follow!.drawings!.order = before.frames[0].drawing;
assert.throws(() => checkedActivityIndex(bad), /画法/);

// 两种入口不可叠加，原题外挂画面只接受 API 2。
attach(2);
assert.throws(() => compile(q, s));
attach(1, { ...ref, api: 1 });
for (const item of [parts[2], entries[2].picture]) Reflect.deleteProperty(item, 'instrument');
assert.throws(() => compile(q, s));
attach(1);
parts[2].tool.ref!.api = entries[2].picture.tool.ref!.api = 3;
assert.throws(() => compile(q, s));

// 观察问没有答卷，不为它签发试做许可。
{
  const input = structuredClone(source), layout = structuredClone(stage);
  const trial = { ...ref, modes: ['guide', 'paper'] };
  Object.assign(input.activity.parts[0], { instrument: trial });
  Object.assign(layout.questions[0].entries[0].picture, { instrument: trial });
  assert.throws(() => compile(input, layout), /观察问不能申请答卷试做/);
}

// 第一问和末问使用同一套公开参数。只迁第一问时，旧图仍须下发给末问。
parts[2].tool = parts[0].tool;
follow[2].frames = follow[0].frames;
entries[2].picture = structuredClone(entries[0].picture);
entries[2].beats = entries[0].beats;
attach(0);
const mixed = compile(q, s);
const sheet = mixed.content.pages as ZonePage[];
withBookActivities(practiceSummary(sheet, sha256).activities, () => {
  const script = sheet[0].zones[0].explanation!.follow!;
  const [first, , last] = pageParts(zone);
  assert.equal(followFrames(zone, first.start, script)[0].drawing, undefined);
  assert.ok(followFrames(zone, last.start, script)[0].drawing);
}, sha256);
attach(2);
assert.throws(() => compile(q, s), /未使用/);
Reflect.deleteProperty(s, 'drawings');
const migrated = compile(q, s);
assert.equal(checkGuideRelease(migrated), TEACHING_TOOL_V2_MIN_VERSION);
assert.equal(migrated.content.pages[0].zones[0].explanation!.follow!.drawings, undefined);
console.log('逐问随书画面与旧图、批改和揭晓兼容');
