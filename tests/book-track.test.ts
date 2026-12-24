/**
 * 斜看数轴容易把落点当次数，倒查莲花容易按花的左右次序错连。
 * 逐个入口核对动作落点、跟读、示范和保留给孩子独立完成的空，不发起语音或识图请求。
 */
import assert from 'node:assert/strict';
import { bookPlan } from '../src/schema/book-activity.ts';
import type { BookExplanation } from '../src/schema/book-explanation.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { renderLayout, type LessonEntry } from '../src/schema/book-lesson-layout.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { flowerCenter, landing, leafCenter, pondEntries, pondLine, trackLayoutSteps } from '../src/schema/book-track-steps.ts';
import { legacyVariant } from './_book-layout.ts';

function inspect(zone: string, length: number) {
  const parts = pageParts(zone);
  assert.equal(parts.length, length);
  assert.deepEqual(lessonFrames(zone, -1), []);
  return parts.map((part, index) => {
    const frames = lessonFrames(zone, part.start);
    const tag = zone + '/' + part.start;
    assert.ok(frames.length >= (frames[0]?.phase === 'jump' ? 2 : 3), tag);
    const cues = new Set<string>();
    for (const [i, f] of frames.entries()) {
      assert.equal(f.step, i, tag);
      assert.equal(!!f.action, i < frames.length - 1, tag);
      assert.ok(f.speech && f.caption && f.summary.includes(f.caption));
      cues.add(f.speech);
      for (const n of f.counts ?? []) cues.add(n);
      if (f.action) {
        const { from } = f.action, to = f.action.gesture === 'tap' ? from : f.action.to;
        for (const [x, y] of [from, to]) assert.ok(x > 0 && x < 800 && y > 0 && y < 340, tag);
        if (f.action.gesture !== 'tap') assert.ok(Math.hypot(from[0] - to[0], from[1] - to[1]) > 45, tag);
      }
    }
    assert.deepEqual(pageCues(zone, part.start), [...cues], tag);
    const last = frames.at(-1)!;
    assert.equal(last.phase, 'fill');
    assert.ok(last.demo?.length);
    const shown = (step: number) => revealedAnswers(part, step);
    if (index || zone !== '84-3') {
      assert.ok(part.cells.every(id => shown(last.step)?.includes(id)), tag);
      assert.ok(part.cells.every(id => !shown(0)?.includes(id)), tag);
    } else assert.deepEqual(shown(last.step), [], '印刷示例不得算作示范了下一格');
    return { frames, demo: last.demo, shown, part };
  });
}

const tracks = inspect('84-3', 18);
let k = 0;
for (const [row, stride] of [3, 6, 9].entries()) {
  for (let end = stride; end <= 18; end += stride, k++) {
    const { frames, shown, demo, part } = tracks[k];
    assert.deepEqual(frames.map(f => f.phase), ['jump', 'fill'], '一跳只做一次手势，落地立即示范');
    assert.deepEqual(frames[0].action, { gesture: 'swipe', from: landing(row, end - stride, 18), to: landing(row, end, 18) });
    assert.deepEqual(frames[0].counts, end === stride ? [...'一二三四五六七八九'].slice(0, stride) : undefined);
    assert.deepEqual(demo, [(end - stride) + ' + ' + stride + ' = ' + end]);
    const previous = end - stride > 3 ? tracks[k - 1].part.cells : [];
    assert.deepEqual(shown(0), previous);
    assert.deepEqual(shown(1), k === 0 ? [] : [...previous, ...part.cells]);
    assert.equal(nextGuideStart('84-3', part.start), tracks[k + 1].part.start);
  }
}
assert.deepEqual(pageCues('84-3', tracks[2].part.start), ['从六再往前跳三格。', '六加三等于九。青蛙第三跳，落在九。']);
for (const [i, [distance, stride, times, other]] of [
  [6, 3, 2, 1], [9, 3, 3, 2], [18, 6, 3, 2], [6, 3, 2], [9, 3, 3], [18, 3, 6], [18, 6, 3],
].entries()) {
  const { frames, demo } = tracks[11 + i], row = stride === 3 ? 0 : 1;
  if (other) assert.deepEqual(frames[1].action, { gesture: 'drag', from: landing(other, distance, 18), to: landing(row, distance, 18) });
  assert.equal(frames.at(-2)?.counts?.length, times);
  assert.equal(demo[0], distance + ' ÷ ' + stride + ' = ' + times);
}

const pond = inspect('85-1', 15);
// 原图三朵花从左向右是 9、7、8，讲稿的反查入口是 9、8、7。
const plan = bookPlan('85-1')!;
assert.ok(plan.layout === 'lotus');
const script: BookExplanation = {
  methods: [{ id: '找花', name: '找花', steps: Array.from({ length: 30 }, (_, i) => ({
    say: '从花找荷叶', hit: i % 2 ? undefined : i < 24 ? '第' + i + '处' : [9, 8, 7][(i - 24) / 2] + '的莲花',
  })) }],
  targets: { '9的莲花': [[298, 195, 416, 262]], '7的莲花': [[457, 195, 578, 262]], '8的莲花': [[615, 195, 742, 262]] },
};
const entries = pondEntries(plan, script);
assert.deepEqual(entries.map(e => [e.hit, e.start, e.box[0]]),
  [['9的莲花', 24, 298], ['7的莲花', 28, 457], ['8的莲花', 26, 615]]);
assert.deepEqual(pondEntries(plan, { ...script, targets: {} }), []);
assert.deepEqual(new Set([...plan.sequence.map(i => plan.starts[i]), ...entries.map(e => e.start)]), new Set(plan.starts));
const targets = [2, 0, 2, 1, 1, 2, 0, 0, 1, 1, 2, 1];
for (const [leaf, f] of targets.entries()) {
  const { frames, demo, part, shown } = pond[leaf];
  assert.deepEqual(frames[1].action, { gesture: 'drag', from: leafCenter(leaf), to: flowerCenter(f) });
  assert.deepEqual(shown(1), part.cells);
  assert.ok(demo[0].endsWith(' = ' + [9, 7, 8][f]));
  const [[l, t], [x, y]] = pondLine(leaf, f);
  assert.ok(l > 160 && l < 900 && Math.abs(x - [357, 517, 677][f]) < 25);
  assert.ok(leaf < 6 ? t < y && y < 225 : t > y && y > 240);
  assert.equal(nextGuideStart('85-1', part.start), leaf < 11 ? pond[leaf + 1].part.start : undefined);
}
for (const [j, f] of [0, 2, 1].entries()) {
  const { frames, shown, part } = pond[j + 12];
  const leaves = targets.flatMap((target, i) => target === f ? [i] : []);
  assert.deepEqual(part.cells, leaves.map(i => pond[i].part.cells[0]));
  for (const [i, leaf] of leaves.entries()) {
    assert.deepEqual(frames[i + 1].action, { gesture: 'drag', from: flowerCenter(f), to: leafCenter(leaf) });
    assert.deepEqual(shown(i + 1), part.cells.slice(0, i + 1));
  }
}

// 另排三朵花，第二片荷叶从商为 9 改成商为 8。反查起点、手势条数和示范都跟随新题。
const next = structuredClone(plan);
next.flowers = [8, 9, 7];
next.expressions[1] = '24÷3';
next.fields[12] = [6, 7];
next.fields[13] = [0, 1, 2, 5, 10];
const entry: LessonEntry = {
  kind: 'lesson', hit: '9的莲花', title: '找商是 9 的荷叶',
  frames: [
    { phase: 'group', gesture: 'tap', caption: '先找 9', speech: '从中间的莲花出发。', ms: 0 },
    { phase: 'move', gesture: 'drag', caption: '45 ÷ 5', speech: '五九四十五。', ms: 0 },
    { phase: 'move', gesture: 'drag', caption: '81 ÷ 9', speech: '九九八十一。', ms: 0 },
    { phase: 'fill', caption: '两片都在下面', speech: '一共有两片。', demo: ['下排 2 片'], ms: 1600 },
  ],
};
const fromFlower = renderLayout(trackLayoutSteps(next, 12), entry);
assert.deepEqual(fromFlower.slice(1, 3).map(f => f.action), [6, 7].map(i =>
  ({ gesture: 'drag', from: flowerCenter(1), to: leafCenter(i) })));
assert.equal(fromFlower.at(-1)!.summary, '找商是 9 的荷叶，两片都在下面，下排 2 片');
assert.deepEqual(renderLayout(trackLayoutSteps(plan, 12), entry), []);
assert.deepEqual(legacyVariant(next, 1).at(-1)!.demo, ['24 ÷ 3 = 8', '8 × 3 = 24']);
assert.deepEqual(legacyVariant(next, 12).at(-1)!.demo, ['0 + 2 = 2（片）']);
console.log('三行跳格与双排荷叶的 33 个入口已核对，反查与示范不占用其他格。');
