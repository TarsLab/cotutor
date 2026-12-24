/**
 * 从书页入口走到示范。检查各组实物与手势、数数同步，容易混用的数量和单位分别核对。
 * 示例问法和仿写不代填答卷，自评每一行单独播放，不设进度或得分。
 */
import assert from 'node:assert/strict';
import { relationPlan, type RelationPlan } from '../src/schema/book-activity.ts';
import { followFrames, initialFollow } from '../src/schema/book-follow.ts';
import { relationLayout } from '../src/schema/book-relations.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { layoutProblem, renderLayout, type LessonEntry } from '../src/schema/book-lesson-layout.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { groupCenter, relationLayoutSteps } from '../src/schema/book-relation-steps.ts';
import { legacyVariant } from './_book-layout.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const frames = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const demo = (zone: string, i: number) => frames(zone, i).at(-1)!.demo!;
const shown = (zone: string, i: number) => revealedAnswers(pageParts(zone)[i], frames(zone, i).length - 1);
for (const zone of [43, 44, 45, 54, 72, 99, 100].flatMap(n => pageZones(n + 5))) {
  const plan = relationPlan(zone);
  if (!plan) continue;
  const script = Array.from({ length: plan.starts.at(-1)! + 1 }, (_, i) => ({ say: '看一看。', hit: '入口' + i }));
  const { entries } = initialFollow(zone, { methods: [{ id: '分组', name: '分组', steps: script }] });
  for (const [i, part] of pageParts(zone).entries()) {
    const steps = lessonFrames(zone, part.start);
    const entry = entries[i];
    assert.ok(entry.kind === 'lesson');
    assert.deepEqual(renderLayout(relationLayoutSteps(plan, i), entry), steps, part.key);
    assert.ok(steps.length >= 2 && steps.at(-1)?.demo?.length, part.key);
    for (const [step, frame] of steps.entries()) {
      assert.equal(frame.step, step);
      assert.doesNotMatch(frame.speech + frame.summary + (frame.counts ?? []).join(''), /NaN|undefined|Infinity/, part.key);
      const { picture, action } = frame;
      assert.ok(picture.kind === 'relations' && picture.index === i);
      if (frame.demo) {
        assert.equal(step, steps.length - 1);
        assert.equal(action, undefined);
        continue;
      }
      assert.ok(action && !frame.ms, part.key);
      assert.deepEqual(revealedAnswers(part, step), []);
      if (picture.display === 'groups') {
        const groups = picture.bands[step].groups, n = groups.length;
        assert.ok(n && groups.every(g => g.size > 0));
        const at = (k: number) => groupCenter(k, n, step, picture.bands.length);
        assert.deepEqual(action.from, at(0));
        if (action.gesture === 'tap') assert.equal(n, 1);
        else assert.deepEqual(action.to, at(n - 1));
        if (frame.counts) assert.equal(frame.counts.length, n);
      }
      for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to]) {
        assert.ok(x > 20 && x < 780 && y > 20 && y < 320, part.key);
      }
    }
  }
}

// 新商品、新价签和新触点只给题面与分句。上排的标题是自己的字幕，不能被下一帧或另一版覆盖。
const stationery: RelationPlan = {
  ...relationPlan('99-3')!, page: 555, starts: [0, 1, 4, 5, 6, 7, 10, 11, 14],
  model: { kind: 'shop', items: [['钢笔', 6], ['铅笔', 3], ['练习本', 4]], first: 3, second: 2,
    equivalent: '书包', example: 6, units: { 钢笔: ['支'], 铅笔: ['支', '枝'], 练习本: ['本'], 书包: ['只'] } },
};
const exchange = relationLayoutSteps(stationery, 6);
const entry: LessonEntry = {
  kind: 'lesson', hit: '换一只书包', title: '算一算书包的价钱',
  frames: [
    { phase: 'count', gesture: 'swipe', speech: '先数铅笔。', caption: '两支铅笔', counts: ['一支', '两支'], ms: 0 },
    { phase: 'ready', gesture: 'tap', speech: '这笔钱正好够买书包。', caption: '一只书包', ms: 0 },
    { phase: 'fill', speech: '书包和两支铅笔一样贵。', caption: '合起来算', demo: ['3 × 2 = 6（元）', '一只书包 6 元。'], ms: 1800 },
  ],
};
const supplySteps = renderLayout(exchange, entry);
const diagram = supplySteps[2].picture;
assert.ok(diagram.kind === 'relations' && diagram.display === 'groups');
assert.deepEqual(diagram.bands.map(row => row.groups.map(g => g.item)), [['铅笔', '铅笔'], ['书包']]);
assert.deepEqual(diagram.bands.map(row => row.label), ['两支铅笔', '一只书包']);
assert.equal(supplySteps[2].ms, 1800);
assert.equal(supplySteps[2].summary, '算一算书包的价钱，合起来算，3 × 2 = 6（元），一只书包 6 元。');
entry.frames[0].caption = '每支铅笔三元';
const revised = renderLayout(exchange, entry)[0].picture;
assert.ok(revised.kind === 'relations' && revised.display === 'groups');
assert.equal(revised.bands[0].label, '每支铅笔三元');
assert.equal(diagram.bands[0].label, '两支铅笔');
const tags = relationLayoutSteps(stationery, 0).picture;
assert.ok(tags.kind === 'relations' && tags.display === 'groups');
assert.deepEqual(tags.bands[0].groups.map(g => g.label), ['6 元', '3 元', '4 元', '？元']);
entry.frames[0].counts!.pop();
assert.match(layoutProblem(exchange, entry)!, /第 1 帧/);
assert.deepEqual(renderLayout(exchange, entry), []);

assert.equal(demo('43-1', 1)[0], '15 ÷ 3 = 5（元）');
assert.equal(demo('43-1', 3)[0], '15 ÷ 5 = 3（个）');
assert.deepEqual(frames('43-1', 3)[0].counts, ['五元', '十元', '十五元']);
assert.deepEqual(demo('44-1', 1), [demo('43-1', 1)[0], demo('43-1', 3)[0]]);
assert.deepEqual(demo('44-2', 2), ['5 双装最便宜。', '每双便宜 1 元。']);
assert.equal(demo('44-4', 2)[0], '30 ÷ 6 = 5（支）');
assert.equal(demo('44-4', 3)[0], '30 ÷ 5 = 6（筒）');
assert.deepEqual(shown('44-5', 6), []);
assert.equal(demo('44-5', 6).length, 2);
assert.deepEqual([0, 1, 2].map(i => demo('45-1', i)[0]), ['5 × 4 = 20（个）', '20 ÷ 5 = 4（串）', '20 ÷ 4 = 5（个）']);
assert.match(demo('45-2', 0)[1], /5 个班/);
assert.match(demo('45-2', 1)[1], /3 个/);
assert.deepEqual(frames('45-3', 1)[1].counts, ['四元', '八元', '十二元']);
assert.deepEqual(shown('45-4', 2), []);
assert.deepEqual([0, 1, 2, 3].map(i => demo('45-5', i)[0]), ['3 × 4 = 12', '4 × 3 = 12', '12 ÷ 3 = 4', '12 ÷ 4 = 3']);
assert.deepEqual(frames('45-5', 0)[0].action, { gesture: 'swipe', from: [235, 81], to: [565, 81] });
for (const i of [0, 1, 2, 3]) assert.equal(frames('45-5', i).at(-2)!.counts?.length, i % 2 ? 3 : 4);

const prices = frames('99-1', 3)[1];
assert.ok(prices.picture.kind === 'relations' && prices.picture.display === 'groups');
assert.deepEqual(prices.picture.bands[1].groups.map(g => g.size), [4, 4, 4], '包装不同，比较总钱数时必须买同样多');
assert.deepEqual(prices.counts, ['二十元', '十二元', '十六元']);
assert.deepEqual(shown('99-1', 0), []);
assert.equal(shown('99-1', 3)?.length, 4);
const variant = legacyVariant({ ...relationPlan('99-1')!, model: { kind: 'compare', item: '袜子', units: ['双'], packs: [[2, 4], [1, 3]], buy: 6 } }, 2);
assert.deepEqual(variant[1].counts, ['十二元', '十八元']);
assert.equal(variant.at(-1)?.demo?.at(-1), '2 双装最便宜。');
assert.deepEqual(pageParts('99-2').map((_, i) => shown('99-2', i)?.length), [0, 0, 0, 1, 0, 1]);
assert.match(demo('99-2', 3)[0], /一个小蛋糕多少钱/);
assert.match(demo('99-2', 5)[0], /9 个这样的小蛋糕/);
assert.match(demo('99-3', 6)[1], /一个足球 45 元/);
assert.deepEqual(shown('99-3', 8), []);

for (const [zone, subject] of [['54-2', 'campus'], ['72-2', 'body']] as const) {
  const { model } = relationPlan(zone)!;
  assert.ok(model.kind === 'reflection' && model.subject === subject);
  const entries = model.rows, parts = pageParts(zone);
  assert.equal(entries.length, 6);
  assert.equal(parts.length, entries.length + 1);
  for (const [i, part] of parts.entries()) {
    assert.deepEqual(part.cells, []);
    assert.equal(nextGuideStart(zone, part.start), undefined);
    const lesson = frames(zone, i);
    if (i) assert.equal(lesson[0].title, entries[i - 1].label);
    const words = lesson.map(f => f.speech + f.summary).join('');
    assert.doesNotMatch(words, /得分|做对|做错了|勋章|几朵/);
    if (subject === 'body') assert.doesNotMatch(words, /导游|介绍学校/);
  }
}
assert.match(frames('72-2', 2)[0].title, /身体尺/);
assert.match(frames('72-2', 3)[0].title, /测量数据/);
const reflection = pageParts('100-1');
const semester = relationPlan('100-1')!.model;
assert.ok(semester.kind === 'reflection');
const reflectionRows = semester.rows.slice(0, -2).map(r => r.label);
assert.equal(reflectionRows.length, 9);
assert.equal(reflection.length, reflectionRows.length + 3);
for (const [i, part] of reflection.entries()) {
  assert.deepEqual(part.cells, []);
  assert.equal(nextGuideStart(part.zone, part.start), undefined, '选中的行讲完就停');
  const lesson = frames(part.zone, i);
  if (i && i <= reflectionRows.length) assert.equal(lesson[0].title, reflectionRows[i - 1]);
  assert.equal(lesson[0].action?.gesture, 'tap');
  assert.doesNotMatch(lesson.map(f => f.speech + f.summary).join(''), /得分|做对|做错了|勋章|几朵/);
}
assert.equal(new Set(reflection.map((_, i) => frames('100-1', i)[0].caption)).size, reflection.length);

// 把同一套成长档案入口放到另一页，再换掉活动主题。行数、位置和跟学由每一份题稿决定。
const report = relationPlan('54-2')!;
for (const zone of ['54-2', '72-2', '100-1']) {
  const { model, fields, starts } = relationPlan(zone)!;
  assert.ok(model.kind === 'reflection');
  const entries = model.rows;
  const moved = { ...report, page: 999, model, fields, starts };
  assert.deepEqual(relationLayout(model), { rows: [], fields, printed: [] });
  assert.equal(entries.length + 1, starts.length);
  assert.ok(entries.every(({ y }, i) => y > (entries[i - 1]?.y ?? 0) && y < 1000));
  for (const i of starts.keys()) assert.deepEqual(legacyVariant(moved, i), frames(zone, i));
}

// 学期末的自由书写没有涂花行。换稿时只替换所选入口的标题和讲词，保留其他行。
const steps = reflection.flatMap(part => [{ say: '想一想。', hit: part.key }, { say: '写下来。' }]);
const follow = initialFollow('100-1', { methods: [{ id: '回顾', name: '回顾', steps }] });
const last = follow.entries.at(-1)!;
assert.ok(last.kind === 'lesson');
last.title = '下次还想试什么';
last.frames[0].speech = '选一个自己想尝试的小办法。';
const changed = followFrames('100-1', reflection.at(-1)!.start, follow);
assert.ok(changed.every(frame => frame.title === last.title && frame.summary.startsWith(last.title)));
assert.equal(changed[0].speech, last.frames[0].speech);
assert.equal(followFrames('100-1', reflection.at(-2)!.start, follow)[0].title, frames('100-1', reflection.length - 2)[0].title);
