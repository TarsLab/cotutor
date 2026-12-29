/**
 * 纯随书小问可单独制稿，不应打包旧数学规则。整题混排时仍沿用联判、原格和旧题面校验。
 */
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { BookExplanationSchema } from '../src/schema/book-explanation.ts';
import { instrumentPart } from '../src/schema/legacy-math/instrument-source.ts';
import { mathPart, mathLessonProblem, publicMathLesson } from '../src/schema/book-lesson-material.ts';
import { mathPicture } from '../src/schema/book-lesson-part.ts';
import { source } from './_book-teaching-tool.ts';

const entry = 'src/schema/legacy-math/instrument-source.ts';
const { metafile } = buildSync({ entryPoints: [entry], bundle: true, packages: 'external', write: false, metafile: true });
// 当前制稿只依赖公开协议、共用字段和脚本身份。旧制稿的布局名与编辑版本不进入这条依赖链。
const sheet = buildSync({ entryPoints: ['src/schema/book-sheet.ts'], bundle: true, packages: 'external', write: false, metafile: true });
assert.deepEqual(Object.keys(sheet.metafile.inputs).sort(), [
  'src/schema/book-lesson-field-source.ts', 'src/schema/book-sheet.ts', 'src/schema/book-teaching-tool.ts',
]);
// 兼容制稿也不能加载画板实现、几何运算或整题验算器。
assert.deepEqual(Object.keys(metafile.inputs).sort(), [
  'src/schema/book-lesson-field-source.ts', 'src/schema/legacy-math/answer-protocol.ts',
  'src/schema/book-answer-edit.ts', 'src/schema/book-answer.ts', 'src/schema/legacy-math/actions.ts', 'src/schema/legacy-math/answer-layouts.ts',
  'src/schema/legacy-math/color.ts', 'src/schema/legacy-math/drawing.ts',
  entry, 'src/schema/legacy-math/layout.ts', 'src/schema/legacy-math/marks.ts',
  'src/schema/legacy-math/measure.ts', 'src/schema/legacy-math/notes.ts',
  'src/schema/legacy-math/preview.ts', 'src/schema/legacy-math/select.ts', 'src/schema/legacy-math/shapes.ts', 'src/schema/legacy-math/table.ts', 'src/schema/book-teaching-tool.ts',
].sort());
const lesson = buildSync({ entryPoints: ['src/schema/lesson.ts'], bundle: true, packages: 'external', write: false, metafile: true });
assert.ok('src/schema/book-answer-edit.ts' in lesson.metafile.inputs);
assert.ok(!('src/schema/book-answer.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/color.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/measure.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/notes.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/layout.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/marks.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/select.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/actions.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/drawing.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/shapes.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/preview.ts' in lesson.metafile.inputs));
assert.ok(!('src/schema/legacy-math/table.ts' in lesson.metafile.inputs));

const [legacy, question, watch] = source.activity.parts;
assert.equal(instrumentPart.safeParse(legacy).success, false);
for (const p of [question, watch]) {
  for (const api of [1, 2]) {
    const tool = { kind: 'instrument', ref: { ...p.tool.ref, api, id: 'another-tool' } };
    const parsed = instrumentPart.parse({ ...p, tool });
    assert.deepEqual(mathPart.parse(parsed), parsed);
    assert.deepEqual(mathPicture(parsed), { kind: 'mathLesson', tool });
  }
}
const [choice, digits] = question.blanks;
assert.ok(instrumentPart.safeParse({ ...question, blanks: Array(9).fill(digits) }).success);
for (const change of [
  { instrument: { ...question.tool.ref, api: 2 } }, { form: ['=□'] }, { calculator: '计算' },
  { blanks: [{ ...choice, many: true }] }, { blanks: [{ kind: 'cut', label: '纸片' }] },
  { blanks: Array(10).fill(digits) }, { blanks: [] }, { tool: watch.tool }, { keys: [['乙']] },
]) {
  const part = { ...question, ...change };
  assert.equal(instrumentPart.safeParse(part).success, false);
  assert.equal(mathPart.safeParse(part).success, false);
}

const script = BookExplanationSchema.parse(source.explanation);
const parts = source.activity.parts.map(p => mathPart.parse(p));
parts[1].coupled = true;
const plan = { ...source.activity, parts, keys: [['乙', '甲'], ['4', '3']] };
assert.equal(mathLessonProblem(plan, script), undefined);
assert.equal('keys' in publicMathLesson(plan, script)!, false);
assert.equal(mathLessonProblem({ ...plan, keys: [['乙', '乙'], ['4', '4']] }, script), '配套解法重复');
assert.equal(mathLessonProblem({ ...plan, printed: ['边数'] }, script), '原格示范与核对依据不符');
parts[1] = mathPart.parse({ ...legacy, blanks: [{ kind: 'cut', label: '纸片' }, digits] });
assert.equal(mathLessonProblem(plan, script), '剪纸请用独立的纸片');
