/** 画面与文字的接合处。两份稿共用教具时，改一份的语速或示范不能污染另一份。 */
import assert from 'node:assert/strict';
import { layout, layoutProblem, legacyFrames, renderLayout, type LessonEntry } from '../src/schema/book-lesson-layout.ts';
import { swipe } from '../src/schema/book-lesson-story.ts';

const plan = layout({ kind: 'columns', each: 2, groups: 2 });
plan.add('count', swipe([40, 60], [80, 60]), 2, '，已数两列');
plan.show(1);
const entry: LessonEntry = {
  kind: 'lesson', hit: '第一问', title: '数一数',
  frames: [
    { phase: 'count', gesture: 'swipe', caption: '数列', speech: '分几列？', counts: ['一', '二'], ms: 210 },
    { phase: 'fill', caption: '算一算', speech: '二二得四。', demo: ['2 × 2 = 4'], ms: 1800 },
  ],
};
const [first, last] = renderLayout(plan, entry);
assert.equal(first.summary, '数一数，数列，已数两列');
assert.equal(last.summary, '数一数，算一算，2 × 2 = 4');
assert.deepEqual([first.ms, last.ms], [210, 1800]);
first.counts!.pop();
last.demo!.pop();
assert.deepEqual(renderLayout(plan, entry).map(f => f.counts ?? f.demo), [['一', '二'], ['2 × 2 = 4']]);
assert.deepEqual(legacyFrames(plan, { title: '旧题', frames: [
  { speech: '数数看。', caption: '看图' }, { caption: '合起来', speech: '四个。', demo: ['4'] },
] }).map(f => f.ms), [0, 1500]);
for (const patch of [{ phase: 'fill' }, { gesture: 'tap' }, { counts: ['一'] }, { demo: ['4'] }, { caption: undefined }] as const) {
  const changed = structuredClone(entry);
  Object.assign(changed.frames[0], patch);
  assert.match(layoutProblem(plan, changed)!, /第一问.*第 1 帧/);
  assert.deepEqual(renderLayout(plan, changed), []);
}
