/**
 * 逐问走九的口诀、棋图和两步题。核对配音次序、指尖落点、完整答卷以及老师能看见的
 * 帮助进度，尤其不能把例题的示范记成孩子已经看过的变式答案。
 */
import assert from 'node:assert/strict';
import { reasoningPlan } from '../src/schema/book-activity.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { renderLayout, type LessonEntry } from '../src/schema/book-lesson-layout.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { cabinX, chess, extraTreesX, fingerTip, passengerX, reasoningLayoutSteps, reasoningReveal, treeX } from '../src/schema/book-reasoning-steps.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';
import { demoInk } from '../src/ui/stage/piano-demo.ts';

const zones = [83, 85, 88].flatMap(pageZones);
assert.equal(zones.length, 9);
assert.equal(zones.flatMap(pageParts).length, 30);
for (const zone of zones) {
  const parts = pageParts(zone);
  for (const [i, part] of parts.entries()) {
    const frames = lessonFrames(zone, part.start);
    assert.ok(frames.length >= 3, part.key);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(frames.flatMap(f => [f.speech, ...f.counts ?? []]))]);
    assert.equal(nextGuideStart(zone, part.start), parts[i + 1]?.start);
    const seen = new Set<string>();
    for (const [j, f] of frames.entries()) {
      assert.equal(f.step, j);
      assert.equal(f.picture.kind, 'reasoning');
      assert.ok(f.speech && f.summary.includes(f.title) && f.summary.includes(f.caption));
      assert.equal(f.phase === 'fill', j === frames.length - 1);
      assert.equal(!!f.action, !f.demo);
      assert.equal(!!f.demo, f.phase === 'fill');
      const action = f.action;
      if (action) {
        const { from } = action;
        const to = action.gesture === 'tap' ? from : action.to;
        for (const [x, y] of [from, to]) assert.ok(x > 0 && x < 800 && y > 0 && y < 340);
        if (action.gesture !== 'tap') assert.ok(Math.hypot(to[0] - from[0], to[1] - from[1]) > 45, part.key);
      }
      const shown = revealedAnswers(part, f.step)!;
      for (const previous of seen) assert.ok(shown.includes(previous), part.key);
      for (const id of shown) {
        assert.ok(parts.slice(0, i + 1).some(p => p.cells.includes(id)), part.key);
        seen.add(id);
      }
    }
    if (zone === '78-1.1' || zone === '78-2') assert.equal(seen.size, 0);
    else assert.ok(part.cells.every(cell => seen.has(cell)), part.key);
  }
}

const at = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const demo = (zone: string, i: number) => at(zone, i).at(-1)!.demo!;

assert.deepEqual(demo('78-1.1', 1), ['四九三十六', '4 × 9 = 36']);
assert.doesNotMatch(pageCues('78-1.1').join(''), /五九|七九|四十五|六十三/);
const paired = pageParts('78-1.2');
for (const [i, n] of [2, 9, 3, 8, 4, 7, 5, 6].entries()) {
  assert.equal(at('78-1.2', i).at(-1)!.action, undefined);
  assert.deepEqual(revealedAnswers(paired[i], 0), paired.slice(0, i).flatMap(p => p.cells));
  const result = demo('78-1.2', i);
  assert.equal(result.at(-1), n + ' × 9 = ' + 9 * n);
  if (i % 2) assert.equal(result[0].slice(-2), String(n * 9).split('').reverse().join(''));
}
assert.doesNotMatch(pageCues('78-2').join(''), /六九|五十四/);
for (const [i, n] of [1, 2, 3].entries()) assert.deepEqual(at('78-2', i)[0].action?.from, fingerTip(n));
const fourth = at('78-2', 2);
assert.deepEqual(fourth[2].action?.from, fingerTip(4));
assert.match(fourth.at(-1)!.caption, /多 1 个十，少 1 个一/);
for (let i = 1; i < 10; i++) assert.ok(fingerTip(i + 1)[0] - fingerTip(i)[0] > 50);

const road = at('80-1.1', 0);
assert.deepEqual(road[0].action, { gesture: 'swipe', from: [treeX(0), 169], to: [treeX(1), 169] });
assert.deepEqual(road[1].counts, [...'二三四五六七八九']);
assert.deepEqual(road.at(-1)!.demo, ['5 × 9 = 45（米）']);
assert.equal(at('80-1.2', 0).at(-1)!.caption, '一共贴多少张？');
assert.equal(at('80-1.2', 1).at(-1)!.caption, '平均每行贴几张？');
assert.equal(at('80-1.3', 1)[1].action?.from[0], extraTreesX);
assert.deepEqual(demo('80-1.3', 1), ['9 × 7 = 63（棵）', '63 + 7 = 70（棵）', '答：第一组浇了 63 棵，第二组浇了 70 棵。']);
assert.deepEqual(demo('80-1.4', 0), ['9 × 9 + 9 = 90（元）', '答：一共需要 90 元。']);
const plus = demoInk('9 × 9 + 9 = 90');
assert.ok(plus && plus.ink.flat().every(([x, y]) => x > 0 && x < plus.width && y > 0 && y < plus.height));

for (let n = 2; n <= 8; n++) {
  const [column, row] = at('80-1.5', n - 2);
  assert.deepEqual(column.action, { gesture: 'swipe', from: chess(n, n - 1, 0), to: chess(n, n - 1, n - 1) });
  assert.deepEqual(row.action?.from, chess(n, n - 2, n - 1), '最下行从拐角左边一颗开始');
  assert.deepEqual(demo('80-1.5', n - 2), [n + ' × ' + n + ' = ' + n ** 2, (n - 1) ** 2 + ' + ' + (2 * n - 1) + ' = ' + n ** 2]);
}

const ride = pageParts('83-1');
assert.equal(at('83-1', 0)[0].action?.from[0], cabinX(0) + passengerX(0));
assert.deepEqual(at('83-1', 2)[1].counts, ['两辆', '三辆', '四辆', '五辆', '六辆']);
for (const i of [0, 1]) assert.deepEqual(demo('83-1', i), ['4 × 3 = 12（人）', '答：一共有 12 人。']);
for (const i of [2, 3]) {
  assert.deepEqual(revealedAnswers(ride[i], 0), [ride[0].cells[1]]);
  assert.deepEqual(demo('83-1', i), ['4 × 3 = 12（人）', '12 ÷ 2 = 6（辆）', '答：一共有 12 人，要坐 6 辆碰碰车。']);
}

// 实物图改用新稿时，第一辆已坐好，手指只经过剩下五辆。用新页自己的格号记下已讲过的量。
const moved = { ...reasoningPlan('83-1')!, page: 888, starts: [0, 1, 3, 4], groups: [['式一', '式二', '人数', '辆数']] };
const layout = reasoningLayoutSteps(moved, 2);
const entry: LessonEntry = {
  kind: 'lesson', hit: '两人一车', title: '换乘碰碰车',
  frames: [
    { phase: 'move', gesture: 'drag', speech: '先坐满一辆。', caption: '两人一车', ms: 0 },
    { phase: 'group', gesture: 'swipe', speech: '从第二辆往后数。', caption: '继续数车', ms: 0,
      counts: ['第二辆', '第三辆', '第四辆', '第五辆', '第六辆'] },
    { phase: 'fill', speech: '正好坐满六辆。', caption: '用总人数求辆数', ms: 1200,
      demo: ['4 × 3 = 12（人）', '12 ÷ 2 = 6（辆）', '12 人要坐 6 辆车。'] },
  ],
};
const replay = renderLayout(layout, entry);
assert.deepEqual(replay.map(f => f.action), at('83-1', 2).map(f => f.action));
assert.equal(replay[1].counts?.[0], '第二辆');
assert.equal(replay[2].demo?.at(-1), '12 人要坐 6 辆车。');
const second = { ...ride[2], start: moved.starts[2] };
assert.deepEqual(reasoningReveal(moved, second, 1), ['888.人数']);
assert.deepEqual(reasoningReveal(moved, second, 2), ['888.式一', '888.式二', '888.人数', '888.辆数']);
entry.frames[1].counts!.shift();
assert.deepEqual(renderLayout(layout, entry), []);
