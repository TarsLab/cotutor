/**
 * 给分类与整理的每种题换号、换材料和格名。独立列出新答案，检查表头换列、图序、
 * 试配阈值、二次分类和计数配音。带新题号的题不能借用旧题的材料。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { sortingAnswers } from '../src/runtime/journal/book-sorting-grade.ts';
import { matchesCount } from '../src/runtime/journal/book-sorting-table.ts';
import { bookActivities, sortingPlan, type SortingPlan } from '../src/schema/book-activity.ts';
import { GuideActivitySchema, lessonLayout } from '../src/schema/book-activity-source.ts';
import { initialFollow } from '../src/schema/book-follow.ts';
import { normalizedActivity } from '../src/schema/book-illustration-legacy.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { checkInk } from '../src/schema/book-sharing-tasks.ts';
import { pairAt, shirtAt } from '../src/schema/book-sorting-scenes.ts';
import { publicSorting, type SortingMaterial } from '../src/schema/book-sorting-source.ts';
import { sortingLayoutSteps, sortingReveal } from '../src/schema/book-sorting-steps.ts';
import { sortingTasks, type SortingTask } from '../src/schema/book-sorting-tasks.ts';
import { mathLesson, mathPaper, noLook } from './_book-math-paper.ts';

const changed: { [K in SortingTask]: [Partial<SortingMaterial[K]>, string] } = {
  balloons: [{ colors: ['蓝', '红', '黄'] }, '3 4 5'],
  life: [{ items: ['橡皮', '蓝铅笔', '红铅笔', '红铅笔'], pencils: ['红铅笔', '蓝铅笔'] }, ''],
  leaves: [{ capacity: 4, names: ['掌形叶', '扇形叶', '细长叶', '宽叶'], items: [
    { name: '扇形叶', angle: 40 }, { name: '掌形叶', angle: 30 }, { name: '细长叶', angle: 10 },
    { name: '细长叶', angle: 0 }, { name: '掌形叶', angle: 20 }, { name: '宽叶', angle: -30 },
    { name: '细长叶', angle: 90 }, { name: '细长叶', angle: 35 },
  ], picture: ['另一堆树叶', 90, 244, 877, 565] }, '2 2 1 1 4 4 1 1'],
  vegetables: [{ names: ['番茄', '胡萝卜', '洋葱', '甜椒', '黄瓜'], extraUnits: [{ unit: '根', labels: ['黄瓜'] }] }, '4 1 2 5 2'],
  people: [{ genders: ['女', '男'], items: [
    { male: false, adult: true, ball: false }, { male: false, adult: false, ball: true },
    { male: true, adult: false, ball: true }, { male: false, adult: false, ball: false }, { male: true, adult: false, ball: false },
  ] }, '3 2 抱球 没抱球 2 3'],
  clothes: [{ items: [{ name: '短裤', color: '#66bb55' }, { name: '上衣', color: '#112233' },
    { name: '长裤', color: '#cc4422' }], focus: [1, 0, 2] }, '上衣 裤子 1 2'],
  animals: [{ items: [{ name: '蝴蝶', kind: '蝶' }, { name: '鲤鱼', kind: '鱼' }, { name: '燕子', kind: '鸟' },
    { name: '喜鹊', kind: '鸟' }], focus: [0, 1, 2] }, '有翅膀 没翅膀 3 1'],
  buttons: [{ boxes: ['蓝方', '红方', '蓝圆', '红圆'], rows: [4, 4, 5, 5] }, '0 3 3 2 3 1 1 0 1 0 3 2 0 0 1 3 0 2'],
  pairs: [{ needed: 3, picks: [[4, 6], [4, 6, 5], [2], [3, 2]], notes: ['看孔数', '找蓝方扣'] }, '0 0 0 1 1 0 0 0'],
  cards: [{ shapes: ['正方形', '圆形', '三角形'] }, '正方形 圆形 三角形 5 6 4'],
  vehicles: [{ target: '水', noun: '船', units: ['艘'] }, '2 0 0 0 0 1 0 0 1'],
  bag: [{ names: ['笔', '书', '本子'], items: ['书', '笔', '笔', '本子'] }, ''],
  votes: [{ items: [['鱼', 2], ['马', 3], ['狗', 5], ['牛', 2], ['猫', 4]], capacity: 5, compare: [0, 3] }, '2 3 5 2 4'],
  signs: [{ shapes: ['圆形', '长方形', '三角形'], colors: ['红圈', '蓝底', '黄底'], compare: [1, 2] },
    '3 4 2 颜色 红圈 蓝底 黄底 个数 2 5 2'],
  differences: [{ items: [[11, 2], [10, 5], [25, 2], [56, 7], [42, 11]], focus: [[0, 4], [2, 3, 4]] }, '减数 一位数 两位数 道数 4 1'],
  classmates: [{ items: [{ male: false, bottles: 0 }, { male: true, bottles: 2 }, { male: false, bottles: 0 }] }, ''],
  shapes: [{ items: [
    { name: '圆', angle: 0 }, { name: '长方体', angle: -90 }, { name: '正方形', angle: 10 },
    { name: '圆柱', angle: 0 }, { name: '正方体', angle: 0 }, { name: '三角形', angle: 40 },
    { name: '长方体', angle: 0 }, { name: '长方形', angle: 0 }, { name: '正方体', angle: 0 },
  ] }, '类别 平面 立体 个数 4 5'],
  journal: [{ balloons: [{ shape: '心形', color: '蓝' }, { shape: '花形', color: '黄' }, { shape: '椭圆形', color: '蓝' }] }, ''],
};

const plans: Record<string, SortingPlan> = {};
function writes(p: SortingPlan) {
  const values = changed[p.task][1].split(' '), ids = p.groups.flat();
  const result = printedCells(p).map(at => ({ at, text: values[ids.indexOf(at)] }));
  if (p.task === 'signs') result.push(...result.slice(0, 3));
  return result;
}
for (const [zone, original] of Object.entries(bookActivities())) {
  if (original.layout !== 'sorting') continue;
  const p = structuredClone(original), id = '换题-' + p.task;
  p.page = 108;
  p.groups = p.groups.map((row, i) => row.map((_, j) => id + i + '-' + j));
  const [patch, answers] = changed[p.task];
  Object.assign(p.material, patch);
  if (p.task === 'pairs') p.fields[2] = p.material.picks[2];
  assert.notDeepEqual(original.material, p.material);
  const { page, kind, starts, method, ...source } = p;
  assert.ok(GuideActivitySchema.safeParse(source).success, id);
  assert.deepEqual(publicSorting(source, {}), source);
  assert.equal(publicSorting({ ...source, material: { ...p.material, answers: [] } }, {}), undefined);
  const missing = normalizedActivity(id, { ...source, material: undefined });
  assert.ok(missing.layout === 'sorting' && !publicSorting(missing, {}));
  assert.deepEqual(normalizedActivity(zone, { ...source, material: undefined }), { ...source, material: original.material });
  for (const [k, v] of Object.entries(p.material)) {
    if (Array.isArray(v) && k !== 'extraUnits')
      assert.equal(publicSorting({ ...source, material: { ...p.material, [k]: [] } }, {}), undefined, id + k);
  }
  const follow = initialFollow(zone, mathLesson(zone, original, []).zones[0].explanation!);
  assert.ok(publicSorting(original, { follow }), zone);
  assert.deepEqual(lessonLayout(source)?.fields, p.fields);
  if (original.task === 'people') {
    const script = mathLesson(zone, original, []).zones[0].explanation!;
    const first = script.methods[0].steps[0];
    first.paper = '8+6=14（人）';
    assert.ok(publicSorting(original, script));
    first.paper = '9+5=14（人）';
    assert.equal(publicSorting(original, script), undefined, '总数相同也要重算各组人数');
  }
  if (original.task === 'vehicles') {
    const stale = structuredClone(follow), entry = stale.entries[0];
    assert.ok(entry.kind === 'lesson');
    entry.frames[0].counts!.reverse();
    assert.equal(publicSorting(original, { follow: stale }), undefined, '读图顺序与车船图序不符');
    const m = structuredClone(original.material);
    Object.assign(m.items[0], { mode: '空' });
    assert.equal(publicSorting({ ...original, material: m }, {}), undefined, '不能把同一辆车标成飞机');
  }
  if (original.task === 'leaves') {
    assert.equal(publicSorting({ ...original, material: { ...original.material, capacity: 5 } }, {}), undefined);
  }
  if (original.task === 'pairs') {
    assert.equal(publicSorting({ ...original, fields: p.fields }, {}), undefined, '试配格与手势不符');
  }
  if (original.task === 'vegetables') {
    const m = structuredClone(original.material);
    m.names[0] = '彩椒';
    assert.equal(publicSorting({ ...original, material: m }, {}), undefined);
    for (const v of m.items) if (v.group === '甜椒') v.group = '彩椒';
    assert.ok(publicSorting({ ...original, material: m }, {}), '换一种合并名称');
    assert.equal(publicSorting({ ...original, material: m }, { follow }), undefined, '跟学还在数旧列');
  }
  if (p.task !== 'bag') assert.equal(publicSorting(source, { follow }), undefined, id + ' 沿用了旧示范');
  const expected = answers ? answers.split(' ') : [];
  assert.deepEqual(sortingAnswers(p, writes(p)), expected, id);
  if (writes(p).length) assert.equal(sortingAnswers(p, writes(p).slice(1)), undefined);
  for (const i of starts.keys()) {
    const { picture, frames } = sortingLayoutSteps(p, i);
    assert.ok(picture.kind === 'sorting');
    if (picture.view === 'sort' || picture.view === 'chart' && picture.set.ids.length) {
      const { ids, bins } = picture.set;
      assert.deepEqual(new Set(bins.flat()), new Set(ids));
      assert.ok(bins.every(row => row.length > 0));
    }
    for (const { action } of frames) {
      if (!action) continue;
      for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to])
        assert.ok(x > 0 && x < 800 && y > 0 && y < 340, id);
    }
  }
  plans[id] = p;
}
assert.equal(Object.keys(plans).length, sortingTasks.length);

const root = await mkdtemp(join(tmpdir(), 'sorting-'));
try {
  await withBookActivities(plans, async () => {
    const get = (task: SortingTask) => sortingPlan('换题-' + task)!;
    const paper = (task: SortingTask) => {
      const p = get(task), id = '换题-' + task;
      const rule = squareRule(mathLesson(id, p, writes(p)), id);
      assert.ok(rule, id);
      return mathPaper(root, rule);
    };
    const bins = (task: SortingTask, step: number) => {
      const { picture } = sortingLayoutSteps(get(task), step);
      assert.ok(picture.kind === 'sorting' && (picture.view === 'sort' || picture.view === 'chart'));
      return picture.set.bins;
    };
    assert.deepEqual(bins('bag', 0), [[1, 2], [0], [3]]);
    assert.deepEqual(bins('life', 1), [[2, 3], [1]]);
    assert.deepEqual(bins('classmates', 1), [[1], [0, 2]]);
    assert.deepEqual(bins('journal', 1), [[1], [0], [2]]);
    assert.deepEqual(bins('cards', 2), [[8, 11], [2, 13], [7]]);
    assert.deepEqual(bins('differences', 3), [[2], [0, 1, 3]]);
    assert.deepEqual(bins('shapes', 2), [[4, 8], [1, 6], [3]]);
    assert.ok(matchesCount(get('vegetables'), '2根', '2', '黄瓜'));
    assert.ok(!matchesCount(get('vegetables'), '1根', '1', '胡萝卜'));
    assert.ok(matchesCount(get('vehicles'), '2艘', '2') && !matchesCount(get('vehicles'), '2辆', '2'));
    const p = get('pairs'), pair = paper('pairs');
    assert.deepEqual(sortingLayoutSteps(p, 2).frames[0].action, { gesture: 'drag', from: pairAt(2), to: shirtAt });
    assert.deepEqual(sortingReveal(p, 3, 1), [p.page + '.' + p.groups[0][3]]);
    pair.items.forEach((item, i) => { item.strokes = checkInk(i === 3 || i === 4); });
    await pair.save();
    assert.ok((await pair.submit(noLook)).medal);
    const leaves = paper('leaves');
    [2, 1, 4, 1].forEach((n, i) => { leaves.items[i * 2 + 1].strokes = encodeMatch(n - 1, 4); });
    await leaves.save();
    assert.ok((await leaves.submit(async () => ({ ok: true, text: '2\n1\n4\n1', ms: 1 }))).medal);
    const animal = paper('animals');
    await animal.save();
    const result = await animal.submit(async () => ({ ok: true, text: JSON.stringify({
      written: ['非鸟类', '鸟类', '2只', '2只'], valid: true, columns: [[1, 2], [3, 4]],
    }), ms: 1 }));
    assert.ok(result.medal);
  });
} finally {
  await rm(root, { recursive: true, force: true });
}
console.log('分类与整理 18 题换条件、换号、换格和原笔交卷通过');
