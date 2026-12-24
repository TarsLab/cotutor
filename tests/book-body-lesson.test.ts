/**
 * 身体尺的 52 个跟学入口和 7 个回顾入口。端点、接续和计数依原图核对，
 * 观察题的示例不进入答格，头长图不以孩子自己的身材作判断。
 */
import assert from 'node:assert/strict';
import { lengthLessonPlan } from '../src/schema/book-activity.ts';
import { ancientX, endpoints, headBottom, headGap, headX, headY, loopFar, loopStart,
  roadStops, spanX, unitNames } from '../src/schema/book-body-points.ts';
import { swipe, tap } from '../src/schema/book-distance-board.ts';
import { bodyLayouts } from '../src/schema/book-distance-tasks.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const zones = [73, 74, 75, 76, 77].flatMap(pageZones);
const questions = zones.filter(z => lengthLessonPlan(z));
assert.equal(zones.length, 10);
assert.equal(questions.length, 9);
assert.deepEqual(new Set(questions.map(z => lengthLessonPlan(z)!.task)), new Set(Object.keys(bodyLayouts)));
assert.equal(questions.flatMap(pageParts).length, 52);
assert.equal(zones.flatMap(pageParts).length, 59);
const frames = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const items = (zone: string, i: number) => {
  const p = frames(zone, i)[0].picture;
  assert.ok(p.kind === 'distance');
  return p.items;
};
const speech = (zone: string, i: number) => frames(zone, i).at(-1)!.speech;
const spoken = (zone: string, i: number) => frames(zone, i).at(-1)!.demo![0];
const visible = (zone: string, i: number) => {
  const p = lengthLessonPlan(zone)!, ids = p.groups.flat().map(c => p.page + '.' + c);
  return revealedAnswers(pageParts(zone)[i], frames(zone, i).length - 1)!.map(cell => ids.indexOf(cell));
};

for (const zone of zones) {
  const plan = lengthLessonPlan(zone);
  for (const [i, part] of pageParts(zone).entries()) {
    const key = zone + '/' + i, steps = frames(zone, i);
    assert.ok(steps.length >= 2, key);
    const cues = steps.flatMap(f => [f.speech, ...f.counts ?? []]);
    assert.ok(cues.every(c => c && !/undefined|NaN/.test(c)), key);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(cues)], key);
    for (const [step, frame] of steps.entries()) {
      assert.equal(frame.step, step);
      assert.doesNotMatch(frame.summary, /向[左右]滑|向右挪|点一下|点这里|拖过去|undefined|NaN/, key);
      if (step === steps.length - 1) {
        assert.ok(frame.demo?.length && !frame.action && frame.speech, key);
        if (!plan || !plan.groups.length) assert.deepEqual(revealedAnswers(part, step), [], key);
        else {
          const shown = visible(zone, i);
          assert.ok(shown.every(n => n >= 0) && shown.length === new Set(shown).size, key);
          assert.ok(plan.fields[i].every(n => shown.includes(n)), key);
        }
        continue;
      }
      assert.deepEqual(revealedAnswers(part, step), [], key);
      const a = frame.action;
      assert.ok(a && !frame.demo && !frame.ms, key);
      for (const [x, y] of a.gesture === 'tap' ? [a.from] : [a.from, a.to]) {
        assert.ok(x >= 18 && x <= 782 && y >= 18 && y <= 322, key);
      }
      if (a.gesture !== 'tap') assert.ok(Math.hypot(a.from[0] - a.to[0], a.from[1] - a.to[1]) >= 40, key);
      if (zone === '72-2') {
        assert.equal(a.gesture, 'tap');
        assert.equal(frame.picture.kind, 'relations');
      } else assert.equal(frame.picture.kind, 'distance');
    }
  }
}

for (const [i, name] of unitNames.entries()) {
  const index = i + 1;
  const unit = items('69-2', index)[0];
  assert.ok(unit.type === 'body' && unit.view === name);
  assert.deepEqual(frames('69-2', index)[0].action, swipe(...endpoints[name]));
}
assert.match(speech('69-2', 1), /宽/);
assert.match(speech('69-2', 2), /中指尖.*手腕/);
assert.match(speech('69-2', 3), /同一只脚.*脚后跟.*脚趾/);
assert.match(speech('69-2', 4), /中指尖.*肘/);
assert.match(speech('69-2', 5), /拇指尖.*中指尖/);
assert.match(speech('69-2', 6), /两臂平伸.*中指尖.*中指尖/);
assert.match(speech('69-2', 7), /脚尖.*脚尖.*不同的脚/);
assert.deepEqual(frames('68-1', 1)[0].action, swipe(...endpoints.身高));
assert.deepEqual(frames('68-1', 2)[0].action, swipe(...endpoints.肩宽));

// 先绕到另一边，再回到原来的记号。不要显示穿过中间的直线箭头。
for (const [zone, i] of [['68-1', 3], ['68-2', 3], ['68-2', 4], ['70-2', 2]] as const) {
  const [a, b] = frames(zone, i);
  assert.deepEqual(a.action, tap(...loopFar));
  assert.deepEqual(b.action, tap(...loopStart));
  assert.ok(a.picture.kind === 'distance' && a.picture.traces.every(t => !t));
}
for (const j of [0, 1, 2]) {
  assert.deepEqual(frames('69-1', 0)[j].action, swipe([spanX(j, 3), 188], [spanX(j + 1, 3), 188]));
}
for (const [i, b] of roadStops.slice(1).entries()) {
  const frame = frames('70-2', 1)[i];
  assert.deepEqual(frame.action, swipe(roadStops[i], b));
  assert.ok(frame.picture.kind === 'distance' && !frame.picture.traces[i]);
}
assert.deepEqual([1, 2, 3].map(i => spoken('70-2', i)), ['弯路 → 步', '树干 → 庹', '福字 → 拃']);
const overview = frames('70-2', 0);
assert.equal(overview.length, 2);
assert.deepEqual(overview[0].action, tap(134, 54));
assert.deepEqual(items('70-2', 0).filter(o => o.type === 'label').map(o => o.value), ['弯路', '树干', '福字', '拃', '庹', '步']);
assert.deepEqual(items('70-2', 0).filter(o => o.type === 'path').map(o => o.after), [1]);
assert.equal(spoken('70-2', 0), '弯路 → 步');
assert.deepEqual(visible('70-2', 0), [0]);
assert.match(speech('68-2', 5), /先留空.*家人帮忙/);
assert.match(speech('70-1', 6), /相同|同一个单位/);
assert.match(speech('71-1', 3), /比如.*十五.*自己的数/);
assert.match(speech('71-1', 4), /先问.*假如.*十五.*九十/);
assert.match(speech('71-1', 5), /量三庹.*更长/);
assert.deepEqual(visible('71-2', 1), []);
for (const i of [0, 1, 2, 3, 4]) {
  const n = 4 + i, s = frames('71-2', i + 2), x = headX(i) + 48;
  assert.equal(headBottom - headY(n), headGap * n);
  assert.deepEqual(s[0].counts, [...'一二三四五六七八'].slice(0, n));
  assert.deepEqual(s[0].action, swipe([x, i === 3 ? headY(n) : headBottom], [x, i === 3 ? headBottom : headY(n)]));
  assert.deepEqual(visible('71-2', i + 2), [i]);
  assert.doesNotMatch(s.at(-1)!.speech, /应该有|标准|你的身高|正常/);
}
assert.equal(ancientX(2) - ancientX(0), 2 * (ancientX(2) - ancientX(1)));
assert.deepEqual(frames('72-1', 3)[1].counts, ['一', '二']);
assert.deepEqual(visible('72-1', 3), [1, 2]);
assert.match(speech('72-1', 3), /一步等于两跬.*平常走路.*迈一次数一步/);
