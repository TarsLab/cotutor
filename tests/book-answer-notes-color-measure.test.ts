/**
 * 制稿到家庭交卷的合成卷。草稿不能替代实测换算，百格图要分清整块与小格，
 * 读尺与画线都按毫米记录。三种声明共享版本门槛，核对依据只进家庭服务。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { gradeMathRow } from '../src/runtime/journal/legacy-math/grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { AnswerCheckSchema, AnswerSchema, NOTES_COLOR_MEASURE_MIN_VERSION, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { mathPart } from '../src/schema/book-lesson-material.ts';
import { batchDemo, batchKeys, sampleInk, sampleRecord, type BatchScale } from '../src/schema/legacy-math/batch-scale.ts';
import { decimalFillMark, fillInk, paintDemo, type DecimalPaint } from '../src/schema/legacy-math/decimal-paint.ts';
import { rulerDemo, segmentInk, segmentLength, type RulerTool } from '../src/schema/legacy-math/ruler.ts';
import { noteLayout } from '../src/schema/legacy-math/notes.ts';
import { colorLayout } from '../src/schema/legacy-math/color.ts';
import { measureLayout } from '../src/schema/legacy-math/measure.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const instrument = { id: 'observe', api: 2, slot: 'main', stateVersion: 1, params: {}, modes: ['guide'] };
const paper: BatchScale = {kind: 'batchScale', material: '纸'};
const paint: DecimalPaint = {kind: 'decimalPaint', value: '1.03', view: '整块和百格'};
const ruler: RulerTool = {kind: 'ruler', article: '线段', size: '3厘米7毫米', start: 2, limit: 6, asks: ['segment']};
const examples = {
  notes: {tool: paper, fields: ['一万张','一亿张'].map(label => ({kind:'text',label})), op:'noteValues',
    values: batchKeys(paper), demo: batchDemo(paper)},
  color: {tool: paint, fields: [{kind:'decimalFill', view:paint.view, label:'涂色'}], op:'colorValues',
    values: [['103']], demo:[paintDemo(paint).line]},
  measure: {tool: ruler, fields: [{kind:'segment', limit:ruler.limit, label:'画线'}], op:'measureValues',
    values: [['37']], demo:[rulerDemo(ruler)]},
};

function sample(kind: keyof typeof examples) {
  const {tool, fields, op, values, demo} = examples[kind];
  const slots = fields.map(({kind: entry, label}, i) => ({name: 's' + (i+1), codec: kind + '@1', label, entry}));
  const bind = slots.map(s => s.name);
  const answer = {version: 1, slots, views: [{kind, layout: tool.kind, bind}]};
  const part = structuredClone({tool, blanks: fields, instrument, answer, prompt: '试一试', lines: demo.length});
  const check = structuredClone({version: 1, rules: [{op, bind, values}]});
  const q = structuredClone(source), s = structuredClone(stage);
  const cells = fields.map((_, i) => '格' + (i+1));
  Object.assign(q.activity.parts[1], part);
  Object.assign(q.activity, {answerChecks: [null, check, null], groups: [cells], fields: [[], fields.map((_, i) => i), []]});
  Reflect.deleteProperty(q.activity, 'keys');
  Object.assign(q.explanation.follow.entries[1].frames[2], {demo});
  const entry = s.questions[0].entries[1];
  Object.assign(entry.picture, {tool: part.tool, instrument: part.instrument});
  entry.beats[2].revealed = cells.map(c => '7.' + c);
  return {q, s, part, check};
}

for (const kind of ['notes','color','measure'] as const) {
  const {q, s, part, check} = sample(kind);
  assert.ok(mathPart.safeParse(part).success);
  for (const conflict of [{instrument: {...instrument, modes:['guide','paper']}}, {instrument:undefined},
    {coupled:true}, {calculator:'计算'}, {form:['填一填']}]) {
    assert.ok(!mathPart.safeParse({...part, ...conflict}).success);
  }
  const {slots, views} = part.answer, rule = check.rules[0];
  assert.ok(!AnswerSchema.safeParse({...part.answer, views:[{...views[0], values:rule.values}]}).success);
  assert.ok(!AnswerSchema.safeParse({...part.answer, slots:[...slots,slots[0]]}).success);
  for (const first of [[], ['?'], Array(9).fill('1')]) {
    assert.ok(!AnswerCheckSchema.safeParse({...check, rules:[{...rule, values:[first,...rule.values.slice(1)]}]}).success);
  }
  const compiled = compile(q,s), old = compile();
  assert.equal(checkGuideRelease(compiled), NOTES_COLOR_MEASURE_MIN_VERSION);
  assert.throws(() => checkGuideRelease(compiled, '0.6.29'), /低估/);
  for (const both of [[old,compiled],[compiled,old]]) assert.equal(packAnswerMinimum(both), '0.6.30');
  const pages = compiled.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
  assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"teacher"|"noteValues"|"colorValues"|"measureValues"|"10000m"/);
  await withBookActivities(summary.activities, async () => {
    const grading = squareRule(pages[0], zone)!, plan = mathLessonPlan(zone)!;
    const ids = [...grading.answers.keys()];
    const grade = (value: string | undefined, i = 0) => gradeMathRow(plan, [ids[i]], [value], grading.answers);
    assert.deepEqual(grade('?'), {verdict:'unclear', corrections:[ids[0]]});
    if (kind === 'notes') {
      assert.ok(sampleRecord(paper, sampleInk('7.5', 2)));
      for (const [i, forms] of batchKeys(paper).entries()) {
        for (const form of forms) assert.equal(grade(form,i).verdict, 'correct');
      }
      assert.deepEqual(grade('1米',1), {verdict:'retry', corrections:[ids[1]]});
    } else if (kind === 'color') {
      const mark = (cells: number[]) => decimalFillMark(paint.view, fillInk(cells));
      assert.equal(grade(mark([0,2,7,41])).verdict, 'correct');
      assert.equal(grade(mark([2,7,41])).verdict, 'retry');
      assert.equal(grade(mark([0,7,7,41])).verdict, 'unclear');
    } else {
      assert.equal(grade(segmentLength(6, segmentInk([4,41]))).verdict, 'correct');
      assert.equal(grade(segmentLength(6, segmentInk([4,42]))).verdict, 'retry');
    }
  });
  function reject(change: (x: ReturnType<typeof sample>) => void) {
    const x = sample(kind);
    change(x);
    assert.throws(() => compile(x.q,x.s));
  }
  reject(x => { x.check.rules[0].op = kind === 'notes' ? 'measureValues' : 'noteValues'; });
  reject(x => { x.check.rules[0].bind[0] = 'elsewhere'; });
  reject(x => { x.part.answer.slots[0].label = '其他'; });
  reject(x => { x.check.rules[0].values[0][0] = '17'; });
  if (kind === 'notes') {
    reject(x => { x.check.rules[0].values[1].pop(); });
    reject(x => { x.part.answer.slots.reverse(); });
  } else reject(x => { x.check.rules[0].values[0].push('38'); });
}

const pair = [{kind:'choice',many:true},{kind:'choice'},{kind:'choice'}];
assert.equal(colorLayout({kind:'areaRuler', identify:true}, pair), 'areaRuler');
assert.equal(colorLayout({kind:'areaRuler', identify:true}, pair.reverse()), undefined);
assert.equal(colorLayout({kind:'decimalTrack', compare:true}, [{kind:'scalePoints'}]), undefined);
assert.equal(noteLayout(paper, [{kind:'text'}]), undefined);
assert.equal(measureLayout({kind:'protractor'}, [{kind:'segment'}]), undefined);
const polygon = {kind:'perimeter', mode:'量边', points:Array(8).fill([0,0])};
assert.equal(measureLayout(polygon, Array(9).fill({kind:'digits'})), 'perimeter');
assert.equal(measureLayout(polygon, Array(8).fill({kind:'digits'})), undefined);
