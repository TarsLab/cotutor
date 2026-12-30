/**
 * 按课本核对 7、8、9 的口诀。逐问跟到底，检查手指落点、按需配音和示范，
 * 尤其防止第一幅借用了第二组的答卷位置，就提前算作孩子看过第二组答案。
 */
import { lessonFrames, pageCues } from './_book-current.ts';
import assert from 'node:assert/strict';
import { multiplesPlan } from '../src/schema/book-activity.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { type LessonEntry } from '../src/schema/book-lesson-layout.ts';
import { renderLayout } from './_book-frames.ts';
import { revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { countY, jumpY, multiplesLayoutSteps, multipleSlot, multipleX, unitX } from '../src/schema/book-multiples-steps.ts';
import { pageParts } from '../src/schema/book-squares.ts';

const lessons = [
  ['73-4', 7, '一七得七 二七十四 三七二十一 四七二十八 五七三十五 六七四十二 七七四十九'],
  ['75-1', 8, '一八得八 二八十六 三八二十四 四八三十二 五八四十 六八四十八 七八五十六 八八六十四'],
  ['77-1', 9, '一九得九 二九十八 三九二十七 四九三十六 五九四十五 六九五十四 七九六十三 八九七十二 九九八十一'],
] as const;

for (const zone of [...lessons.map(l => l[0]), '75-2']) {
  const parts = pageParts(zone);
  for (const [i, part] of parts.entries()) {
    const frames = lessonFrames(zone, part.start);
    assert.ok(frames[0]?.action && frames.filter(f => f.action).length >= 2, part.key);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(frames.flatMap(f => [f.speech, ...f.counts ?? []]))]);
    const seen = new Set<string>();
    for (const [j, f] of frames.entries()) {
      assert.equal(f.step, j);
      assert.equal(f.phase === 'fill', j === frames.length - 1);
      assert.equal(!!f.demo, f.phase === 'fill');
      assert.ok(f.speech && f.summary.includes(f.title) && f.summary.includes(f.caption));
      const a = f.action;
      if (a) {
        const to = a.gesture === 'tap' ? a.from : a.to;
        for (const [x, y] of [a.from, to]) assert.ok(x > 0 && x < 800 && y > 0 && y < 340);
        if (a.gesture !== 'tap') assert.ok(Math.hypot(to[0] - a.from[0], to[1] - a.from[1]) > 45);
      }
      if (f.demo) assert.equal(f.action, undefined);
      const shown = revealedAnswers(part, j)!;
      assert.ok(shown.every(id => parts.slice(0, i + 1).some(p => p.cells.includes(id))), part.key);
      assert.ok([...seen].every(id => shown.includes(id)));
      for (const id of shown) seen.add(id);
    }
    assert.equal(nextGuideStart(zone, part.start), parts[i + 1]?.start);
    if (zone !== '75-2' && !i) assert.equal(seen.size, 0);
    else if (zone === '77-1' && i === 9) assert.ok([...seen].every(id => id.includes('数轴')));
    else assert.ok(part.cells.every(id => seen.has(id)), part.key);
  }
}

for (const [zone, k, facts] of lessons) {
  const parts = pageParts(zone);
  assert.equal(parts.length, k + (k === 9 ? 1 : 0));
  for (const [i, part] of parts.slice(0, k).entries()) {
    const n = i + 1, v = n * k;
    const [one, second, multiply, last] = lessonFrames(zone, part.start);
    if (!i) {
      assert.deepEqual(one.counts, [...'一二三四五六七八九'].slice(0, k));
      assert.deepEqual(one.action, { gesture: 'swipe', from: [unitX(k, 0), countY], to: [unitX(k, k - 1), countY] });
    } else if (k !== 9) {
      assert.ok(one.action?.gesture === 'drag');
      assert.deepEqual(one.action.to, multipleSlot(k, n, k === 7));
    }
    if (k === 7) {
      assert.ok(second.action?.gesture === 'drag');
      assert.equal(second.action.from[0], multipleX(k, n, k === 7));
      assert.equal(second.action.to[0], multipleX(k, n, k === 7));
    } else {
      assert.deepEqual(second.action, { gesture: 'swipe', from: [multipleX(k, i, false), jumpY], to: [multipleX(k, n, false), jumpY] });
    }
    assert.equal(last.action, undefined);
    if (n > 1) {
      assert.equal(multiply.caption, i * k + ' + ' + k + ' = ' + v);
      assert.ok(!revealedAnswers(part, multiply.step)!.includes(part.cells.at(-1)!));
    }
    assert.deepEqual(last.demo, [facts.split(' ')[i], k + ' × ' + n + ' = ' + v, ...(k === n ? [] : [n + ' × ' + k + ' = ' + v])]);
  }
}

// 同一个 24 可以先是落点和左式，右式和口诀要再动一次才揭晓。跨到下一问只引用落点。
const [, , third, fourth] = pageParts('75-1');
assert.deepEqual(revealedAnswers(third, 1), []);
assert.deepEqual(revealedAnswers(third, 2), third.cells.slice(0, 2));
assert.deepEqual(revealedAnswers(third, 3), third.cells);
assert.deepEqual(revealedAnswers(fourth, 0), [third.cells[0]]);
const patterns = lessonFrames('77-1', pageParts('77-1').at(-1)!.start);
assert.match(patterns[2].caption, /十位每次大 1，个位每次小 1/);
assert.match(patterns.at(-1)!.caption, /加 10 再减 1/);
const gaps = pageParts('75-2');
assert.deepEqual(gaps.map(p => lessonFrames(p.zone, p.start).at(-1)?.demo?.[0]), [
  '五八（四十）', '二八（十六）', '八八（六十四）', '（三）八二十四', '（六）八四十八', '（七）八五十六',
]);

// 同一页换成另一组留空，再调换次序。只有一列时用点按，避免要求孩子在原地滑动。
const switched = { ...multiplesPlan('75-2')!, page: 888, starts: [0, 1, 2, 4, 5, 8],
  gaps: ['_八五十六', '一八_', '二八_', '_八四十', '三八_', '六八_'] };
assert.deepEqual(multiplesLayoutSteps(switched, 0)?.picture, lessonFrames('75-2', gaps[5].start)[0].picture);
assert.deepEqual(multiplesLayoutSteps(switched, 2)?.picture, lessonFrames('75-2', gaps[1].start)[0].picture);
assert.equal(multiplesLayoutSteps({ ...switched, gaps: ['_八十七'] }, 0), undefined);
const single = multiplesLayoutSteps(switched, 1)!;
assert.ok(single.picture.kind === 'multiples' && single.picture.groups === 1);
const entry: LessonEntry = {
  kind: 'lesson', hit: '数一列', title: '一八（　）',
  frames: [
    { phase: 'count', gesture: 'swipe', speech: '顺着这一列往下数。', caption: '数一数', ms: 0 },
    { phase: 'group', gesture: 'tap', speech: '这里正好一列。', caption: '只有一列', ms: 0 },
    { phase: 'fill', speech: '一八得八。', caption: '一个八', demo: ['一八（得八）', '1 × 8 = 8'], ms: 1300 },
  ],
};
const one = renderLayout(single, entry);
assert.deepEqual(one[1].action, { gesture: 'tap', from: [400, 165] });
assert.equal(one[2].summary, '一八（　），一个八，一八（得八），1 × 8 = 8');
entry.frames[1].gesture = 'swipe';
assert.deepEqual(renderLayout(single, entry), []);
