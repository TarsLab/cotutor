/**
 * 独立答卷的两轮识图边界。替身只观察传入数据，校验越组、改请求、缺件和失败时不能出凭据。
 * 真实随书脚本的正反例另在交卷、整册和制稿回归执行。
 */
import assert from 'node:assert/strict';
import { activities, gradings, scripts } from './_book-current.ts';
import { testSheet } from './_book-answer-sheet.ts';
import { gradePaper, paperFeedback } from '../src/runtime/journal/book-paper-judge.ts';
import { paperJudge, withSheetPreview } from '../src/runtime/journal/book-sheet-grade.ts';
import { gradingRows, type SquareRule } from '../src/runtime/journal/book-grade-rules.ts';
import type { SquareSubmission } from '../src/schema/index.ts';
import type { Look } from '../src/scenes/look.ts';

const zone = '76-1.3', plan = activities[zone], ref = gradings[zone];
const [cells] = gradingRows(zone), [first, second, other] = cells;
const rule: SquareRule = { zone, answers: new Map(cells.map((id, i) => [id, ref.keys[i]])),
  sheetZone: { id: zone, kind: 'problem', label: zone, box: [0, 0, 999, 999],
    teacher: { grading: ref, paper: plan.paper } } };
const items: SquareSubmission[] = [first, second].map(cell => ({ cell, strokes: [[[10, 10], [50, 250]]] }));
const sheet = testSheet(rule, items);
const good = { verdict: 'correct' }, failed = { verdict: 'unavailable' };
const rows = { kind: 'rows', ids: [first] }, image = { kind: 'look', prompt: '只读孩子写的字', image: 'paper' };
const read = (run: (args: unknown) => unknown, look: Look = async () => { throw Error('不可用'); }) =>
  gradePaper(run, rule, [[first], [second]], false, items, '测试', look, sheet);
const reply = (requests: unknown[], results: unknown[] = [good, good]) => ({ requests, results });
// 一组手写、一组本地操作。第一轮即使声称都正确，请过识图的组也不能因此取到凭据。
const local = (run: Parameters<typeof gradePaper>[0], groups = [[first], [second]]) =>
  gradePaper(run, rule, groups, true, items, '测试', undefined, sheet);
const saved = { verdict: 'saved' };
for (const need of [rows, image]) {
  const mixed = (input: unknown) => {
    assert.ok(!Object.hasOwn(input as object, 'replies'));
    const { groups } = input as { groups: string[][] };
    return reply(groups.flat().includes(first) ? [need] : [], groups.map(() => good));
  };
  assert.deepEqual(await local(mixed), [saved, good], '独立组可以签收');
  assert.deepEqual(await local(mixed, [[first, second]]), [saved], '互相依赖的格一起留给家人看');
}
assert.deepEqual(await local(() => reply([], [saved, good])), [failed, good], '判题程序不能自行宣称已保存');
assert.deepEqual(await local(() => reply([{ ...rows, ids: [other] }])), [failed, failed], '无识图时仍检查越界请求');
let calls = 0;
const look: Look = async opts => {
  assert.equal(opts.image, sheet.image);
  calls++;
  return { ok: true, text: '32', ms: 1 };
};
for (const requests of [[{ ...rows, ids: [other] }], [rows, rows], [{ ...image, image: 'work' }]])
  assert.deepEqual(await read(() => reply(requests), look), [failed, failed]);
assert.equal(calls, 0);
for (const requests of [[rows, image, image], [{ ...image, model: '自行选择' }], [{ ...image, image: '其他卷面' }]])
  await assert.rejects(read(() => reply(requests), look));
assert.equal(calls, 0);
assert.deepEqual(await read(input => {
  assert.doesNotMatch(JSON.stringify(input), /Buffer|image\/jpeg|家庭路径|测试|"hints"/);
  return reply(Object.hasOwn(input as object, 'replies') ? [image] : [rows]);
}, look), [failed, failed]);
assert.equal(calls, 1, '第二轮不能追加识图');
assert.deepEqual(await read(() => reply([rows, image])), [failed, failed]);
assert.deepEqual(await read(() => reply([rows, image]), async o => o.prompt === image.prompt
  ? { ok: false, error: '识图失败', ms: 1 } : look(o)), [good, failed]);
for (const text of ['32', '32\n32\n25']) {
  const both = { ...rows, ids: [first, second] };
  assert.deepEqual(await read(() => reply([both]), async () => ({ ok: true, text, ms: 1 })),
    [{ verdict: 'unclear' }, { verdict: 'unclear' }], '转写错位时即使判据声称通过也不给凭据');
}
for (const invalid of [{ ...good, corrections: [0] }, { ...good, medal: true }, { verdict: 'retry', corrections: [1] },
  { verdict: 'unclear', corrections: [0, 0] }, { verdict: 'retry', unit: '米', value: '7' }, { verdict: 'other' }])
  assert.deepEqual(await read(() => reply([], [invalid, good])), [failed, good]);
assert.deepEqual(await read(() => reply([], [good])), [failed, failed]);
assert.deepEqual(await read(() => reply([], [{ verdict: 'retry', corrections: [0] }, good])),
  [{ verdict: 'retry', corrections: [first] }, good]);
const status = { passed: [first], medal: false, verdict: 'retry' };
assert.equal(paperFeedback(() => '答错了。', rule, false, status, items), '');
assert.equal(paperFeedback(() => ({ medal: true }), rule, false, status, items), undefined);
const load = () => paperJudge('临时家庭', '课本', plan.page, rule);
assert.equal(await withSheetPreview('临时家庭', () => undefined, load), undefined);
const body = scripts[ref.sha256];
assert.equal(await withSheetPreview('临时家庭', () => '!' + body.slice(1), load), undefined);
assert.ok(await withSheetPreview('临时家庭', () => body, load));
