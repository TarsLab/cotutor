/** 原图教具的题面约束。旧包补齐参数后也走相同校验，换题只依赖稿件提供的题型和数字。 */
import assert from 'node:assert/strict';
import { GuideActivitySchema, type GuideActivity } from '../src/schema/book-activity-source.ts';
import { bookPlan } from '../src/schema/book-activity.ts';
import { illustrationProblem, missingFactor } from '../src/schema/book-illustration.ts';
import { normalizedActivity } from '../src/schema/book-illustration-legacy.ts';

const original = ['39-1', '39-2', '39-3', '74-1.1', '74-1.2', '74-1.3', '74-2', '76-1.1', '76-1.2', '76-1.3',
  '76-1.4', '76-1.5', '79-1.1', '79-1.2', '79-1.3', '79-1.4'];
function oldPaper(id: string) {
  const { groups, fields, anchor, pencil, whole, extra } = bookPlan(id)!;
  return GuideActivitySchema.parse(JSON.parse(JSON.stringify({ layout: 'custom', groups, fields, anchor, pencil, whole, extra })));
}
function variant(id: string, change: object = {}) {
  const a = GuideActivitySchema.parse({ ...normalizedActivity(id, oldPaper(id)), ...change });
  assert.ok(a.layout === 'illustration');
  return a;
}
for (const id of original) {
  const a = variant(id);
  assert.equal(illustrationProblem(a), undefined, id);
  assert.equal(normalizedActivity('新题', a), a);
  assert.match(illustrationProblem({ ...a, fields: a.fields.slice(1) })!, /答格/);
  if (a.pictures) assert.match(illustrationProblem({ ...a, pictures: [] })!, /裁图/);
}
assert.ok(!GuideActivitySchema.safeParse({ ...variant('74-1.2'), weeks: [3, 5] }).success);
const unmapped: GuideActivity = oldPaper('39-1');
assert.equal(normalizedActivity('另一个题号', unmapped), unmapped);
assert.deepEqual(missingFactor('7×_=42'), { each: 7, groups: 6, left: false });
assert.deepEqual(missingFactor('_×6=42'), { each: 6, groups: 7, left: true });
for (const bad of ['_×_=7', '3×4=12', '4×_=9', '_×3=30']) assert.equal(missingFactor(bad), undefined);
assert.match(illustrationProblem(variant('74-1.3', { leaves: [6, 6, 4, 2, 5] }))!, /配对/);
assert.match(illustrationProblem(variant('76-1.5', { jumps: [[21, 7], [21, -8]] }))!, /数列/);
assert.ok(!GuideActivitySchema.safeParse({ ...variant('79-1.3'), answers: ['21'] }).success);
