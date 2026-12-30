/**
 * 用合成题检验随书答卷和教师判据的边界。作答问、旁观问同卷，不需要访问家庭或制稿仓。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import variant from '@jitl/quickjs-singlefile-cjs-release-sync';
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
import { BookExplanationSchema } from '../src/schema/book-explanation.ts';
import { checkedActivity, publicActivity } from '../src/schema/book-illustration-source.ts';
import { mathLessonProblem } from '../src/schema/book-lesson-material.ts';
import { packAnswerMinimum } from '../src/schema/book-answer.ts';
import { publicData, sheetPart } from '../src/schema/book-sheet.ts';
import { pageOptions } from '../src/schema/book-lesson-ink.ts';
import { pageMark, sheetPrintedText } from '../src/ui/stage/book-option-ink.ts';
import { sheetRecord } from '../src/schema/book-sheet-record.ts';
import { prepareSheetFrame, validateSheetFrame, type SheetInput } from '../src/schema/book-sheet-frame.ts';
import type { GuideRelease, Zone } from '../src/schema/index.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { splitGuideUnit } from '../src/memory/textbook-guide-parts.ts';
import { loadSheetJudges, loadTeachingTool, prepareGuideTools, toolIndex, toolScripts } from '../src/memory/textbook-guide-tools.ts';
import { runSheetChecks } from '../src/runtime/journal/book-sheet-grade.ts';
import { compile, sha256, source } from './_book-teaching-tool.ts';

const ref = (data: Buffer) => ({ bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') });
const judge = Buffer.from('({cells}) => ({verdict: cells[0].read === cells[0].keys[0] ? "correct" : "retry"})');
const view = Buffer.from('input=>({v:1,state:{},tree:{tag:"field",index:1}})');
const trial = Buffer.from('input=>({})');
const checker = { id: 'tally-check', ...ref(judge) };
const q = structuredClone(source);
const part = q.activity.parts[1];
const sheet = { v: 1, id: 'tally', params: { capacity: 4 } };
Object.assign(part, { sheet });
Object.assign(q.activity, { judges: [null, checker, null] });
const pack = parseZonePack(JSON.stringify(compile(q)));
pack.sha256 = jsonDigest(pack.content);
assert.equal(packAnswerMinimum([pack]), '0.6.32');
const zone = pack.content.pages[0].zones[0] as Zone;
const material = zone.teacher?.activity;
assert.ok(material?.layout === 'mathLesson');
const explanation = BookExplanationSchema.parse(zone.explanation);
const visible = publicActivity(material, explanation);
assert.ok(visible?.layout === 'mathLesson' && visible.parts[1].sheet);
assert.deepEqual(checkedActivity(zone), { problems: [], source: visible });
const copy = structuredClone(zone);
const copied = copy.teacher?.activity;
assert.ok(copied?.layout === 'mathLesson' && checkedActivity(copy).source);
copied.judges = undefined;
assert.equal(checkedActivity(copy).source, undefined);
assert.equal(publicActivity(copied, explanation), undefined);
assert.doesNotMatch(JSON.stringify(visible), /tally-check|judges|"keys"|sha256/);
assert.ok(mathLessonProblem({ ...material, judges: [checker, null, null] }, explanation));
assert.ok(mathLessonProblem({ ...material, judges: undefined }, explanation));
for (const bad of [{ v: 2 }, { id: 'unregistered-bars' }, { digit: [0] }, { reveal: [[2]] }, { params: { a: [{ keys: [] }] } }, { params: { a: { criteria: {} } } }])
  assert.equal(sheetPart.safeParse({ ...part, sheet: { ...sheet, ...bad } }).success, false);
for (const bad of [null, JSON.parse('{"__proto__":{}}'), { constructor: 'x' }, { nested: { teacher: {} } },
  { data: Array(513).fill(0) }, { x: Infinity }, { text: '人'.repeat(2049) }]) assert.equal(publicData(bad), false);

// 新题可以把大小写字母都列为正确选项，乘号仍是另一个选项。
const variants = structuredClone(material);
const option = variants.parts[1].blanks[0];
assert.ok(option.kind === 'choice' && variants.keys);
option.choices = ['x', 'X', '×'];
variants.keys[0] = ['x', 'X'];
assert.equal(mathLessonProblem(variants, explanation), undefined);
variants.keys[0] = ['x', 'x'];
assert.equal(mathLessonProblem(variants, explanation), '同一格写法重复');
variants.keys[0] = ['x', '*'];
assert.match(mathLessonProblem(variants, explanation)!, /选项或作答依据不符/);
// 开发期未签答卷程序的题稿不能靠删除声明退回宿主判题。
for (const missing of [0, 1, 2]) {
  const incomplete = structuredClone(source);
  Reflect.deleteProperty(incomplete.activity.parts[missing], 'sheet');
  assert.throws(() => compile(incomplete));
}
for (const extra of [{ answer: { version: 1 } }, { instrument: part.tool.ref }, { coupled: true }])
  assert.equal(sheetPart.safeParse({ ...part, ...extra }).success, false);

// 只有演示的小问可以挂不落笔的随书草稿。它有自己的装订位置，不能挟带正式答格或共享记录。
const memo = structuredClone(q);
const scratch = { id: 'sheet-local-calendar', label: '排月历' };
Object.assign(memo.activity.parts[2], { sheet: { v: 1, params: {}, scratch } });
const scratchPack = parseZonePack(JSON.stringify(compile(memo)));
assert.ok(toolScripts(scratchPack).some(m => m.id === scratch.id));
assert.equal(sheetPart.safeParse({ ...part, sheet: { ...sheet, scratch } }).success, false);
for (const extra of [{ note: true }, { draft: true }, { id: 'other' }, { reads: [{ row: 0 }] }])
  assert.equal(sheetPart.safeParse({ ...memo.activity.parts[2], sheet: { v: 1, params: {}, scratch, ...extra } }).success, false);

const raw = Buffer.from(JSON.stringify(pack));
const { baseSha256, questions } = splitGuideUnit(pack);
const unit = { id: 'geometry', title: '图形', ...ref(raw), parts: { v: 1, revision: 1, baseSha256,
  questions: questions.map(({ page, zone, data }) => ({ page, zone, ...ref(data) })) } } as const;
const scripts = toolScripts(pack).map(s => ({ ...s, ...ref(s.id === checker.id ? judge : s.id === sheet.id ? view : trial) }));
assert.deepEqual(scripts.map(s => s.id), ['unregistered-bars', 'tally', 'tally-check']);
const index = toolIndex(unit.id, pack, scripts)!;
assert.throws(() => toolIndex(unit.id, pack, scripts.map(s => s.id === checker.id ? { ...s, ...ref(trial) } : s)), /判据/);
const release: GuideRelease = { v: 2, title: '合成', source: sha256, extractor: pack.content.extractor, revision: 1,
  commit: 'f'.repeat(40), delivery: 'batch', units: [unit], minCotutor: '0.6.32',
  tools: { scripts, indexes: [{ unit: unit.id, ...ref(index) }] } };
const dir = await mkdtemp(join(tmpdir(), 'cotutor-sheet-'));
try {
  await writeFile(join(dir, unit.sha256 + '.zones.json'), raw);
  const files = new Map([view, judge, trial].map(f => [ref(f).sha256, f]));
  const receive = async ({ sha256 }: { sha256: string }) => files.get(sha256)!;
  await prepareGuideTools(dir, pack, release, receive);
  const target = { page: 7, zone, start: 2 };
  const request = { ...target, slot: 'answer', mode: 'answer' as const };
  assert.equal((await loadTeachingTool(dir, release, request))?.source, view.toString());
  assert.equal((await loadSheetJudges(dir, release, target.page, target.zone, [target.start])).get(target.start), judge.toString());
  for (const bad of [{ start: 4 }, { slot: 'frame' }, { slot: 'judge' }, { slot: 'judge', mode: 'judge' },
    { mode: 'paper' }, { mode: 'guide' }, { zone: { ...zone, teacher: undefined } }])
    assert.equal(await loadTeachingTool(dir, release, { ...request, ...bad } as typeof request), undefined);
  await assert.rejects(prepareGuideTools(dir, pack, { ...release, tools: { ...release.tools!,
    scripts: scripts.map(s => s.id === sheet.id ? { ...s, ...ref(judge) } : s) } }, receive), /判据/);
  await writeFile(join(dir, 'tools', checker.sha256 + '.js'), Buffer.alloc(judge.length));
  await assert.rejects(loadSheetJudges(dir, release, target.page, target.zone, [target.start]), /改动/);
} finally { await rm(dir, { recursive: true, force: true }); }

const input: SheetInput = {
  api: 3, v: 1, params: {}, prompt: '记录', group: 0, count: 1, blanks: visible.parts[1].blanks,
  ink: [[], []], trial: false, crop: false, draft: false, listen: false,
  state: {}, disabled: false, review: false, seed: 1, event: { type: 'click', target: 'add' },
};
const loose: SheetInput = { ...input, year: 2028, ink: [], blanks: [] };
const menu = { v: 1, state: {}, tree: { tag: 'select', children: [{ tag: 'option', children: ['二月'] }] } };
assert.doesNotThrow(() => validateSheetFrame(menu, loose));
for (const cell of [0, 'note']) assert.throws(() => validateSheetFrame({ ...menu, edits: [{ cell, ink: [] }] }, loose));
const field = { tag: 'field', index: 1 };
const frame = { v: 1, state: {}, tree: { tag: 'fragment', children: [
  { tag: 'button', events: { click: 'add' }, children: ['加一'] }, field,
] }, edits: [{ cell: 0, ink: [[[1, 0]]] }] };
assert.equal(validateSheetFrame(frame, input), frame);
const styled = { ...frame, styles: [['.label', 'color:red']] };
const prepared = prepareSheetFrame(styled, input, 's-17');
assert.equal(prepared.frame, styled);
assert.equal(prepared.styles, '[data-sheet-root="s-17"] :is(.label){color:red}');
assert.equal(prepareSheetFrame(styled, input, 's-18').styles, '[data-sheet-root="s-18"] :is(.label){color:red}');
assert.throws(() => prepareSheetFrame(styled, input, 's-17"] body'));
assert.throws(() => prepareSheetFrame({ ...styled, styles: [['.label', 'position:fixed']] }, input, 's-17'));
// 同一行下一帧仍重新验属性和选择器。相邻声明的括号不能抵消，变量只允许宿主提供的局部名。
const styleFrame = { ...styled, styles: [[':is([data-tip="a"],.label)', 'width:calc(var(--col) + var(--pitch,1px))']] };
for (let i = 0; i < 2; i++) {
  assert.match(prepareSheetFrame(styleFrame, input, 's-17').styles, /var\(--pitch,1px\)/);
  styleFrame.styles[0][1] = 'width:var(--col);height:var(--other)';
  assert.throws(() => prepareSheetFrame(styleFrame, input, 's-17'));
  styleFrame.styles[0][1] = 'width:calc(var(--col) + var(--pitch,1px))';
}
for (const css of [['.label', 'color:red)'], ['.a)', 'color:red'], [':is('.repeat(5) + '.a)))))', 'color:red'],
  ['.a', 'width:calc(1px;height:1px)'], ['.a', 'width:calc(' + '('.repeat(8) + '1px' + ')'.repeat(9)],
  ['.a', 'color:VAR(--evil)'], ['.a', 'width:var(--col,var(--evil))']])
  assert.throws(() => prepareSheetFrame({ ...frame, styles: [css] }, input, 's-17'));
const attrs = Object.fromEntries(Array.from({ length: 48 }, (_, i) => ['data-a' + i, i]));
const full = { ...menu, tree: { tag: 'div', attrs } };
assert.doesNotThrow(() => validateSheetFrame(full, loose));
assert.throws(() => validateSheetFrame({ ...full, tree: { ...full.tree, other: 1 } }, loose));
attrs['data-more'] = 1;
assert.throws(() => validateSheetFrame(full, loose));
for (const patch of [{ disabled: true }, { review: true }, { event: undefined }, { event: { type: 'tick' } },
  { event: { type: 'blur' } }, { event: { type: 'cancel' } }]) assert.throws(() => validateSheetFrame(frame, { ...input, ...patch }));
for (const bad of [{ cell: 'note', ink: [] }, { cell: 1, ink: [] }, { cell: 2, ink: [] }, { cell: 0, ink: [[[3, 0]]] },
  { cell: 0, ink: [[[1, -1]]] }, { cell: 0, ink: [[[1, 0]], [[1, 0]]] }])
  assert.throws(() => validateSheetFrame({ ...frame, edits: [bad] }, input));
for (const node of [{ tag: 'script' }, { tag: 'foreignObject' }, { tag: 'div', attrs: { style: { position: 'fixed' } } },
  { tag: 'div', attrs: { 'data-paper-head': true, style: { position: 'sticky' } } },
  { tag: 'button', attrs: { onClick: 'oops' } }, field, { tag: 'draft' }, { tag: 'trial' }, { tag: 'listen' },
  { tag: 'path', attrs: { fill: 'url(https://example.invalid)' } }, { tag: 'span', attrs: { 'data-cell': '7.边数' } }])
  assert.throws(() => validateSheetFrame({ ...frame, tree: { tag: 'div', children: [field, node] } }, input));
for (const css of [['.abc', 'background:url(http://example.invalid)'], ['.abc', 'position:fixed'], ['*}body{', 'color:red'],
  ['[data-paper-head]', 'position:sticky'],
  ['[data-x="("]),body,:is(b', 'color:red'], ['.x','background:var(--other)'], ['.x','margin:calc(0']])
  assert.throws(() => validateSheetFrame({ ...frame, styles: [css] }, input));

// 原页取印刷格的通用回显。首问是观察问，末格在附卷，二者都不占原页位置。
const echoPart = structuredClone(visible.parts[1]);
echoPart.blanks = [
  { label: '词卡', kind: 'record', codec: { type: 'columns', values: [['红', '蓝'], ['花', '叶']] } },
  { label: '数位', kind: 'record', codec: { type: 'keys', y: 6, symbols: ['一', '二'], limit: 4 }, append: '…' },
  { label: '选项', kind: 'choice', choices: ['甲', '乙'], onPage: true },
  { label: '图上', kind: 'record' },
];
const echo = pageOptions({ parts: [visible.parts[0], echoPart], fields: [[], [1, 0, 2, 3]],
  groups: [['A', 'B', 'C', 'D']], printed: ['A', 'B', 'C'] });
assert.deepEqual([...echo.keys()].sort(), ['A', 'B', 'C']);
assert.equal(pageMark(echo.get('B')!, [[[1, 2]], [[2, 1]]]), '蓝花');
assert.equal(pageMark(echo.get('B')!, [[[1, 3]], [[2, 1]]]), undefined);
const digits = echo.get('A')!;
assert.equal(sheetPrintedText(digits, pageMark(digits, [[[2, 6]], [[1, 6]]])!), '二一…');
assert.equal(pageMark(echo.get('C')!, [[[1, 0]]]), '甲');

const record = { label: '点', kind: 'record', codec: { type: 'pairs', y: 4, count: 2 } } as const;
assert.equal(sheetRecord(record, [[[1, 4], [3, 4]]])?.complete, false);
assert.equal(sheetRecord(record, [[[1, 4], [3, 4]], [[4, 4], [2, 4]]])?.complete, true);
assert.equal(sheetRecord(record, [[[1, 4], [3, 4]], [[3, 4], [2, 4]]]), undefined);
const module = await newQuickJSWASMModuleFromVariant(variant);
const sample = { input: { v: 1 as const, params: {}, cells: [{ index: 1, ink: [], read: '4', keys: ['4'] }] }, group: ['本格'] };
const run = (code: string) => runSheetChecks(module, code, [sample])[0];
const other = { ...sample, group: ['另一格'] };
assert.deepEqual(runSheetChecks(module, '()=>({verdict:"retry",corrections:[0]})', [sample, other]),
  [sample, other].map(s => ({ verdict: 'retry', corrections: s.group })));
assert.ok(runSheetChecks(module, '()=>({verdict:"retry",corrections:[1]})', [sample, other])
  .every(s => s.verdict === 'unavailable'));
assert.deepEqual(run(judge.toString()), { verdict: 'correct' });
assert.deepEqual(run('()=>({verdict:"retry",corrections:[0]})'), { verdict: 'retry', corrections: ['本格'] });
for (const code of ['()=>process.env', '()=>fetch("/")', '()=>Date.now()', '()=>Math.random()', '()=>{while(true){}}',
  '()=>({verdict:"correct",medal:true})', '()=>({verdict:"retry",corrections:[1]})', '()=>({verdict:"correct",corrections:[0]})'])
  assert.equal(run(code).verdict, 'unavailable');
assert.deepEqual(run(judge.toString()), { verdict: 'correct' });
