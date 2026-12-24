/**
 * 复习练习的逐问跟学。核对孩子按原题格子求助时能看到对应演示，
 * 一张卡、一串香包和一条口诀连线的示范都能回看到原来的位置。
 */
import assert from 'node:assert/strict';
import { practicePlan } from '../src/schema/book-activity.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { cardAt, factAt, matchRoute, mixedAt, sachetLayout, symbolAt } from '../src/schema/book-practice-steps.ts';
import { cmX, rulerHome, rulerLine } from '../src/schema/book-length-steps.ts';
import { animalCard, carPositions, chickHome, residents } from '../src/schema/book-situation-steps.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const zones = [100, 101, 102, 103].flatMap(pageZones).filter(practicePlan);
const fixedCars = [5, 6, 7, 8, 9].map(n => '103.98-格' + n);
const fixedCounts: Record<string, number> = { '95-1': 10, '95-2': 0, '98-1': 4, '98-2': 5, '98-3': 4 };
assert.deepEqual(zones, ['95-1', '95-2', '96-1', '96-2', '97-2', '97-3', '97-4', '97-5', '97-6', '98-1', '98-2', '98-3']);
assert.deepEqual(zones.map(zone => pageParts(zone).length), [11, 4, 3, 10, 8, 6, 2, 2, 5, 6, 13, 5]);
for (const zone of zones) {
  const plan = practicePlan(zone)!;
  const all = new Set<string>();
  for (const [index, part] of pageParts(zone).entries()) {
    assert.equal(nextGuideStart(zone, part.start), plan.starts[index + 1]);
    const frames = lessonFrames(zone, part.start);
    assert.ok(frames.length >= 2);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(frames.flatMap(f => [f.speech, ...f.counts ?? []]))]);
    for (const [step, frame] of frames.entries()) {
      assert.deepEqual(frame.picture, { kind: 'practice', task: plan.task, material: plan.material, index });
      assert.equal(frame.step, step);
      assert.ok(frame.speech && frame.caption && frame.summary.includes(frame.caption));
      if (step === frames.length - 1) {
        assert.ok(frame.demo?.length && !frame.action && frame.phase === 'fill');
        const shown = revealedAnswers(part, step)!;
        const example = zone === '95-2' || zone === '95-1' && index === 10 || zone === '98-3' && index === 4;
        let expected = example ? [] : part.cells;
        if (zone === '98-1' && index >= 2) expected = ['103.98-方向' + (index - 1)];
        if (zone === '98-2' && index >= 6) expected = index === 6 ? fixedCars : [];
        assert.deepEqual(shown, expected, part.key);
        shown.forEach(c => all.add(c));
      } else {
        assert.deepEqual(revealedAnswers(part, step), []);
        const action = frame.action!;
        for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to])
          assert.ok(x > 0 && x < 800 && y > 0 && y < 340, part.key);
      }
    }
  }
  assert.equal(all.size, fixedCounts[zone] ?? plan.groups.flat().length, zone);
}

const frames = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const demo = (zone: string, i: number) => frames(zone, i).at(-1)!.demo!;
const facts = practicePlan('95-1'), sachets = practicePlan('96-1'), match = practicePlan('96-2');
const symbols = practicePlan('97-2'), mixed = practicePlan('97-3'), homes = practicePlan('98-1'), vehicles = practicePlan('98-2');
assert.ok(facts?.task === 'factsLife' && sachets?.task === 'sachets' && match?.task === 'matchFacts');
assert.ok(symbols?.task === 'symbols' && mixed?.task === 'mixed' && homes?.task === 'homes' && vehicles?.task === 'cars');
const { cars } = carPositions(vehicles.material);
const { point } = sachetLayout(sachets.material, 1);
assert.deepEqual(facts.material.expressions.map(expr => factAt(expr).value), [27, 28, 42, 64, 3, 4, 6, 53, 25, 15]);
assert.deepEqual(frames('95-1', 0).map(f => f.counts?.length), [9, 3, undefined]);
assert.deepEqual(frames('95-1', 4)[1].counts, ['一个', '两个', '三个']);
assert.deepEqual([7, 8, 9].map(i => frames('95-1', i)[1].caption), ['五九四十五', '二四得八', '三七二十一']);
assert.deepEqual(demo('95-1', 10), ['每盘放 3 个苹果，9 盘一共有几个苹果？', '3 × 9 = 27（个）', '答：一共有 27 个苹果。']);

assert.deepEqual(frames('95-2', 0).slice(0, 2).map(f => f.action!.from), [cardAt(0), cardAt(9)]);
assert.deepEqual(frames('95-2', 2)[1].action, { gesture: 'tap', from: cardAt(9) });
assert.deepEqual(demo('95-2', 1), ['类别　一位数　两位数']);
assert.deepEqual(demo('95-2', 2), ['张数　9　11']);
assert.deepEqual(demo('95-2', 3), ['三角形 3 张，圆形 2 张，四边形 4 张。']);

const across = { gesture: 'swipe', from: point(0, 0), to: point(0, 5) };
const down = { gesture: 'swipe', from: point(0, 0), to: point(3, 0) };
assert.deepEqual(frames('96-1', 1).slice(0, 2).map(f => f.action), [across, down]);
assert.deepEqual(frames('96-1', 2).slice(0, 2).map(f => f.action), [down, across]);
assert.deepEqual([0, 1, 2].map(i => demo('96-1', i)[0]), ['8 × 3 = 24（个）', '24 ÷ 6 = 4（个）', '24 ÷ 4 = 6（串）']);

const results = [3, 4, 6, 32, 35, 16, 9, 8, 5, 8];
for (const [i, row] of [3, 0, 2, 0, 1, 4, 3, 0, 1, 4].entries()) {
  const { from, to } = matchRoute(i, match.material);
  assert.equal(to[1], 44 + row * 63);
  assert.equal(from[0] < to[0], i < 5);
  assert.deepEqual(frames('96-2', i)[0].action, { gesture: 'drag', from, to });
  assert.equal(frames('96-2', i)[1].caption, match.material.rhymes[row]);
  assert.equal(demo('96-2', i)[0].replaceAll(' ', ''), match.material.expressions[i] + '=' + results[i]);
}

for (const [i, text] of ['6×6=36', '2×6=12', '4×9>34', '8÷2<8', '30÷6=5', '5×7>32', '8×9<73', '9÷3=3'].entries()) {
  assert.equal(demo('97-2', i)[0].replaceAll(' ', ''), text);
  const { operation, source } = symbolAt(i, symbols.material);
  assert.equal(operation, i === 0 || i === 4);
  assert.deepEqual(frames('97-2', i)[1].action, { gesture: 'drag', from: [source, 290], to: [400, 84] });
}
for (const [i, numbers] of [[35, 55], [63, 73, 80], [48, 78], [63, 60, 54], [42, 12, 10, 8], [54, 24, 20, 16]].entries()) {
  const { first, jumps, value, answer } = mixedAt(i, mixed.material);
  assert.deepEqual([first, ...jumps.map(j => j.n)], numbers);
  assert.equal(numbers.at(-1), value);
  assert.deepEqual(demo('97-3', i), [answer]);
  assert.equal(frames('97-3', i).length, jumps.length + 2);
}
const subtract = frames('97-3', 5);
assert.match(subtract[2].summary, /从54减30到24，这一步减4/);
assert.doesNotMatch(subtract[2].summary, /到16/);
assert.match(subtract.at(-1)!.summary, /从54减30到24，再减4到20，再减4到16/);
for (const [i, n] of [4, 9].entries()) {
  const compare = frames('97-4', i);
  assert.deepEqual(compare.at(-2)?.action, { gesture: 'swipe', from: [cmX(5), 183], to: [cmX(7), 183] });
  assert.deepEqual(demo('97-4', i), ['7 − 5 = 2（厘米）', i ? '铅笔比小刀长 2 厘米。' : '小刀比铅笔短 2 厘米。']);
  const measure = frames('97-5', i);
  assert.deepEqual(measure[0].action, measure[2].action);
  assert.deepEqual(measure[1].action, { gesture: 'drag', from: [cmX(0), rulerHome], to: [cmX(0), rulerLine] });
  assert.deepEqual(measure[2].action, { gesture: 'swipe', from: [cmX(0), rulerLine], to: [cmX(n), rulerLine] });
  assert.equal(measure[2].counts?.length, n);
  assert.equal(cmX(n) - cmX(0), n * (cmX(1) - cmX(0)));
  assert.ok(demo('97-5', i)[0].endsWith(n + ' 厘米。'));
}
assert.deepEqual([0, 1, 2, 3, 4].map(i => demo('97-6', i)[0]),
  ['亮亮身高 1 米', '亮亮身高 1 米 30 厘米', '手掌宽 7 厘米', '一步大约长 35 厘米', '学校的旗杆高 13 米']);

for (const [i, { house }] of residents(homes.material).entries()) {
  const steps = frames('98-1', i + 2);
  assert.deepEqual(steps[0].action, { gesture: 'drag', from: animalCard(i), to: house });
  assert.deepEqual(steps[1].action, { gesture: 'swipe', from: chickHome, to: house });
  const dx = house[0] - chickHome[0], dy = house[1] - chickHome[1];
  assert.ok(Boolean(dx) !== Boolean(dy));
  const direction = dx ? dx < 0 ? '西' : '东' : dy < 0 ? '北' : '南';
  assert.deepEqual(steps[2].demo, ['小' + '兔羊猫狗'[i] + '家在小鸡家的' + direction + '面。']);
  assert.deepEqual(pageParts('98-1')[i + 2].cells, ['103.98-' + direction, '103.98-方向' + (i + 1)]);
}

// 原书第二排右侧也有一辆浅蓝色客车，最后一排三辆都要点到。
const byType = [[1], [4, 11, 14, 18], [2, 3, 5, 10, 13, 15, 16], [7, 9, 17], [6, 8, 12, 19, 20, 21]];
for (const [i, ids] of byType.entries()) {
  const tapped = frames('98-2', i + 1).slice(0, -1).map(f => f.action);
  assert.deepEqual(tapped, ids.map(n => ({ gesture: 'tap', from: cars[n - 1].at })));
  assert.ok(demo('98-2', i + 1)[0].includes(' ' + ids.length + ' 辆'));
}
assert.equal(new Set(cars.map(c => String(c.at))).size, 21);
assert.deepEqual(frames('98-2', 6)[0].counts, ['六辆', '十二辆', '十八辆', '二十一辆']);
assert.deepEqual([8, 9, 10].flatMap(i => demo('98-2', i)), ['车顶', '有小牌子', '没有小牌子']);
assert.deepEqual(demo('98-2', 11), ['车顶有小牌子的车共 7 辆。']);
assert.deepEqual(demo('98-2', 12), ['21 − 7 = 14（辆）']);
assert.deepEqual(frames('98-3', 0)[0].counts, ['一', '二', '三']);
assert.deepEqual(frames('98-3', 2)[1].counts, ['一种', '两种', '三种']);
assert.deepEqual(frames('98-3', 3)[0].counts, ['六只', '十二只', '十八只']);
assert.deepEqual(demo('98-3', 1), ['3 + 6 = 9（只）', '答：养了 9 只鸡。']);
assert.deepEqual(demo('98-3', 3), ['3 × 6 = 18（只）', '答：养了 18 只鸭。']);
assert.deepEqual(demo('98-3', 4), ['鸡和鸭一共有多少只？', '9 + 18 = 27（只）', '答：一共 27 只。']);
