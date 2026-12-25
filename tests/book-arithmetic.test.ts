/** 第 84、89、97 页的三张口算表用相同流程。核对版面次序、讲稿、示范和交卷的位置。 */
import assert from 'node:assert/strict';
import { shortenExercises } from './_book-short-exercises.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { compileActivity } from '../src/memory/textbook-activity-index.ts';
import { followFrames, initialFollow } from '../src/schema/book-follow.ts';
import { squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { activityProblems } from '../src/schema/book-activity-source.ts';
import { bookPlan } from '../src/schema/book-activity.ts';
import { parseArithmetic } from '../src/schema/book-arithmetic.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { multiplicationFact, num } from '../src/schema/book-lesson-story.ts';
import { lessonFrames } from '../src/schema/book-lesson-steps.ts';
import { PAGE_STARTS, pageParts } from '../src/schema/book-squares.ts';
import type { Zone } from '../src/schema/zones.ts';

assert.equal(multiplicationFact(2, 5), '二五一十');
assert.equal(multiplicationFact(5, 2), '二五一十');
assert.equal(multiplicationFact(2, 4), '二四得八');
assert.equal(multiplicationFact(5, 4), '四五二十');
assert.equal(num(10), '十');

const template = bookPlan('84-2');
assert.ok(template?.layout === 'arithmetic');
const other = '89-1';
const groups = [[0, 3, 6, 9], [2, 5, 8, 11], [1, 4, 7, 10]].map(row => row.map(i => '89-格' + i));
const expressions = ['72÷9', '28÷4', '5×9', '42÷7', '64−8', '30÷6', '27÷3', '54+6', '45÷9', '3×7', '32÷8', '56÷8'];
const otherPlan = bookPlan(other);
assert.ok(otherPlan?.layout === 'arithmetic');
assert.deepEqual(otherPlan.groups, groups);
assert.deepEqual(otherPlan.expressions.map(exp => exp.replace('-', '−')), expressions);
function verify(id: string, expected: number[]) {
  const p = bookPlan(id);
  assert.ok(p?.layout === 'arithmetic');
  const { starts, method, kind, page, ...activity } = structuredClone(p);
  const ids = activity.groups.flat();
  const parts = activity.expressions.map(hit => ({
    hit: hit.replace('-', '−'), focus: '辨认符号', facts: ['按符号选方法'], needs: '口算', difficulty: '退位',
    misconception: '看错符号', evidence: '能说出方法',
    approaches: [{ name: '口算', when: '想不出', check: '看符号', hint: '看中间', stop: '让孩子算' }],
  }));
  const q: Zone = {
    id, label: id, kind, box: [100, 100, 900, 800],
    teacher: { activity, teaching: { intent: '选合适的口算方法', parts },
      prep: [{ method, goal: '口算', when: '卡住', needs: '乘法口诀', hint: '看符号', stop: '停在得数前' }] },
    regions: ids.map(id => ({ id, kind: 'write', label: id, cell: 'blank', box: [100, 200, 130, 230] })),
    explanation: { methods: [{ id: method, name: method, steps: parts.flatMap(({ hit }, i) => [
      { hit, say: '先看符号' }, { say: '核对得数', write: [{ at: ids[i], text: String(expected[i]) }] },
    ]) }] },
  };
  const sheet = { page, zones: [q] };
  const rule = squareRule(sheet, id);
  assert.ok(rule, id);
  const fields = pageParts(id);
  let start: number | undefined = 0;
  for (const [i, n] of expected.entries()) {
    assert.equal(start, starts[i]);
    const frames = lessonFrames(id, starts[i]);
    assert.deepEqual(frames.map(f => f.action?.gesture), ['tap', 'swipe', undefined]);
    assert.equal(frames.at(-1)?.demo?.[0].replaceAll(' ', ''), parts[i].hit + '=' + n);
    assert.deepEqual(fields[i].cells, [page + '.' + ids[i]]);
    assert.equal(rule.answers.get(fields[i].cells[0]), String(n));
    start = nextGuideStart(id, starts[i]);
  }
  assert.equal(start, undefined);
  // 单列、长短行混排以及折行时，下一问和交卷仍跟着稿中展平的格序走。
  if (id === other) for (const rows of [[1], [1, 1, 1], [1, 3, 2], [9, 3], [10, 2]]) {
    const copy = structuredClone(q), script = copy.explanation!;
    copy.id = '口算加练';
    script.follow = initialFollow(id, script);
    shortenExercises(copy, rows);
    if (rows[0] === 10) {
      assert.throws(() => compileActivity(page, copy), /作答格过多/);
      continue;
    }
    const plan = compileActivity(page, copy);
    assert.deepEqual(plan.groups.map(g => g.length), rows);
    withBookActivities({ [copy.id]: plan }, () => {
      const rule = squareRule({ page, zones: [copy] }, copy.id)!;
      const parts = pageParts(copy.id);
      assert.deepEqual([...rule.answers.values()], expected.slice(0, plan.starts.length).map(String));
      for (const [i, start] of plan.starts.entries()) {
        assert.equal(nextGuideStart(copy.id, start), plan.starts[i + 1]);
        assert.deepEqual(parts[i].cells, [page + '.' + ids[i]]);
        const picture = followFrames(copy.id, start, script.follow)[0].picture;
        assert.ok(picture.kind === 'arithmetic' && picture.result === expected[i]);
      }
    });
  }
  const second = q.explanation!.methods[0].steps[1].write![0];
  second.text = '99';
  assert.equal(squareRule(sheet, id), undefined);
  second.text = String(expected[0]);
  activity.sequence[1] = 0;
  assert.match(activityProblems(q).join(), /跟学顺序/);
}
verify('84-2', [7, 9, 8, 19, 7, 28, 48, 9, 27, 7, 9, 6]);
verify('97-1', [6, 63, 20, 18, 5, 36, 6, 45, 5, 24, 42, 48, 6, 23, 23]);
verify(other, [8, 7, 45, 6, 56, 5, 9, 60, 5, 21, 4, 7]);
assert.match(lessonFrames(other, PAGE_STARTS[other][4])[1].speech, /四和四.*六十/);
assert.match(lessonFrames('84-2', template.starts[8])[1].speech, /二和七.*二十/);
for (const invalid of ['7÷0', '8÷3', '99+1', '12×3', '7-8', '72÷8=9', '9*7', '11÷11']) {
  assert.equal(parseArithmetic(invalid), undefined, invalid);
}
