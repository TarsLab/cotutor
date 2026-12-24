/**
 * 两单元每个题型都换一份材料和一套格名。手工列出参考值，检查改题后主讲、
 * 跟学与交卷能否发现旧数据。实物记录只查格序，不能拿示范值评判孩子量的物品。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { distanceAnswers, distanceMark } from '../src/runtime/journal/book-distance-grade.ts';
import { guideOnly, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { bookActivities, type LengthLessonPlan } from '../src/schema/book-activity.ts';
import { GuideActivitySchema, lessonLayout } from '../src/schema/book-activity-source.ts';
import { crossingMap, rectangle, tap } from '../src/schema/book-distance-board.ts';
import { distanceBoards } from '../src/schema/book-distance-demos.ts';
import { encodeSpan } from '../src/schema/book-distance-material.ts';
import { publicDistance } from '../src/schema/book-distance-source.ts';
import { distanceLayoutSteps, distanceReveal } from '../src/schema/book-distance-steps.ts';
import { distanceOperation, distanceTasks, type DistanceTask } from '../src/schema/book-distance-tasks.ts';
import { initialFollow } from '../src/schema/book-follow.ts';
import { normalizedActivity } from '../src/schema/book-illustration-legacy.ts';
import { renderLayout } from '../src/schema/book-lesson-layout.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { checkInk } from '../src/schema/book-sharing-tasks.ts';
import { distanceKeys } from './_book-distance.ts';
import { mathLesson, mathPaper, noLook } from './_book-math-paper.ts';

function change({ task, material: m }: LengthLessonPlan): string {
  if ('questions' in m) for (const q of m.questions) q.options.reverse();
  switch (task) {
    case 'spans':
      m.counts = [3, 5];
      m.questions[1].ask = '量同一张课桌，孩子量了3拃，老师量了5拃。谁的一拃长？';
      return '4个 孩子 都用同一根纸条量';
    case 'centimeter': m.item.span = [2, 9]; return '7';
    case 'pace': m.steps = 7; return '';
    case 'pencil': m.item.span = [3, 9]; return '6';
    case 'align': m.poses.reverse(); return '尺子斜了 沿边对齐 零没对齐';
    case 'fingers': m.end = 8; m.lengths = [3, 7]; return '3 7';
    case 'board': m.counts.reverse(); m.measures.reverse(); return '米尺 刚量到的地方 m';
    case 'meter': m.step = 25; return '4 100';
    case 'height': m.mark = 122; return '';
    case 'bench': m.items[0].size = 290; m.items[1].options.reverse(); return '留白 √ √ 留白 √ 留白';
    case 'footprints': m.feet = 6; m.pencils = 5; return '6 5';
    case 'longest': m.spans = [[1, 9], [1, 10], [0, 8]]; return '2';
    case 'compare': m.pairs = [[50, '厘米', 1, '米'], [2, '米', 2, '米'], [9, '米', 9, '厘米']]; return '＜ ＝ ＞';
    case 'crayon': case 'strips': m.items[0].span = [2, 7]; m.items[1].span = [1, 8]; return '5 7';
    case 'rope': m.metres = 2; return '';
    case 'readings': m.rows[0].start = 0; m.rows[2].approx = false; return '√ √ 留白';
    case 'estimate': m.items.reverse(); m.mark = 413; return '';
    case 'cut': m.step = 20; m.removed = 40; return '100 2 60';
    case 'tools': m.tools.reverse(); m.questions.reverse(); return '测量轮 皮尺 卷尺 软尺';
    case 'tilt': m.angles = [-12, 0, 18]; return '向右上斜 水平放 向右下斜';
    case 'draw': m.length = 5; m.end = 7; return '5';
    case 'straight': m.lines = ['水平', '弧线', '波浪', '上斜']; return '是线段 不是线段 不是线段 是线段';
    case 'sides': m.shapes[0].inner = [0, 2]; return '5 3 4';
    case 'boat': m.points[1] = [537, 129]; m.options.reverse(); return '连线 连线 连线 3';
    case 'copy': m.length = 7; m.end = 11; return '7';
    case 'flag': m.end = 8; m.lengths = [2, 4, 7]; m.markers.reverse(); return '2 4 7';
    case 'pole': m.parts = 9; return '小学生 米';
    case 'units': m.examples.unshift(m.examples.splice(1, 1)[0]); return '米 厘米 厘米';
    case 'edges': m.item = '课桌'; m.width = 410; return '';
    case 'blocks': m.solids.reverse(); m.names.reverse(); return '12 12';
    case 'objects': m.examples.reverse(); return '米 米 厘米 厘米';
    case 'crossing': m.straight = 5; m.turns[0] = [123, 118]; m.labels.reverse(); m.foods.reverse(); return '5';
    case 'recall': m.item.span = [3, 7]; return '100 4';
    case 'organize': m.length = 6; return '';
    case 'clip': m.items[0].length = 4; m.items[1].length = 5; return '4 5';
    case 'rectangle': m.width = 5; m.height = 3; m.side = 4; return '5 5 3 3 4 4 4 4';
    case 'practice': m.items.reverse(); return '';
    case 'count': delete m.shapes[1].inner; delete m.shapes[2].inner; return '5 5 4';
    case 'chooseUnit': m.examples.reverse(); return '米 米 厘米 米 厘米 厘米';
    case 'chain': m.metres = 2; m.items.reverse(); return '';
    case 'half': m.object = '彩带'; m.left = 7; return '14 28';
    case 'golomb': m.ticks = [0, 2, 5, 6]; m.lengths.reverse(); return '6 5 4 3 2 1';
    case 'reflection': m.paper = 4; return '';
    case 'clothing': m.parts.reverse(); m.questions.reverse(); return '绕腰一圈 从一边肩头到另一边肩头 头顶';
    case 'bodyRecord': m.parts.reverse(); m.extra = '腕围'; return '';
    case 'stride': m.spans = 5; return '上一拃的终点 每一步尽量一样长';
    case 'bodyUnits':
      m.parts.reverse();
      m.questions.reverse();
      return '迈一步，前后两脚尖之间 两臂平伸，两手中指尖之间 张开手量拇指尖到中指尖 从中指尖到肘 同一只脚的脚跟到脚尖 从中指尖到手腕 一根手指的宽';
    case 'partners': m.tool = '皮尺'; m.columns.reverse(); return '';
    case 'fit': m.targets = ['庹', '步', '拃']; return '步 庹 拃';
    case 'objectRecord': m.screen = 4; m.span = 18; m.counts = [4, 6]; return '';
    case 'heads': m.heights = [8, 6, 4, 7, 5]; return '8 6 4 7 5';
    case 'ancient': m.divisions = 8; return '一拃 一跬 两跬';
  }
}

const plans: Record<string, LengthLessonPlan> = {};
const expected = new Map<DistanceTask, string[]>();
for (const [zone, original] of Object.entries(bookActivities())) {
  if (original.layout !== 'lengthLesson') continue;
  const p = structuredClone(original), id = '换题-' + p.task;
  p.page = 108;
  p.groups = p.groups.map((row, i) => row.map((_, j) => id + i + '-' + j));
  if (p.notes) p.notes = p.notes.map((_, j) => id + '记' + j);
  const solution = change(p), values = solution ? solution.split(' ') : [];
  assert.notDeepEqual(p.material, original.material, id);
  const { page, kind, method, starts, ...source } = p;
  const old = distanceKeys[p.task], activity = old ? { ...source, distanceKey: values.slice(-old.length) } : source;
  assert.ok(GuideActivitySchema.safeParse(activity).success, id);
  assert.deepEqual(publicDistance(activity, {}), source, id);
  assert.deepEqual(lessonLayout(activity)?.fields, p.fields);
  assert.equal(publicDistance({ ...activity, material: { ...p.material, answers: values } }, {}), undefined);
  const missing = { ...source, material: undefined }, foreign = normalizedActivity(id, missing);
  assert.ok(foreign.layout === 'lengthLesson' && !publicDistance(foreign, {}));
  const fallback = old ? { distanceKey: old } : {};
  assert.deepEqual(normalizedActivity(zone, missing), { ...source, material: original.material, ...fallback });
  if (old) {
    assert.equal(publicDistance(source, {}), undefined);
    assert.equal(publicDistance({ ...source, distanceKey: ['无此选项'] }, {}), undefined);
  }
  const follow = initialFollow(zone, mathLesson(zone, original, []).zones[0].explanation!)!;
  assert.ok(publicDistance({ ...original, ...fallback }, { follow }), zone);
  if (['centimeter', 'pencil', 'align', 'meter', 'bench', 'cut', 'readings', 'straight', 'tools', 'units',
    'draw', 'sides', 'copy', 'flag', 'crossing', 'rope', 'half', 'golomb', 'clip', 'rectangle', 'heads'].includes(p.task))
    assert.equal(publicDistance(activity, { follow }), undefined, id + ' 沿用了旧示范');
  if (p.task === 'board') {
    const entry = follow.entries[4];
    assert.ok(entry.kind === 'lesson');
    assert.deepEqual(renderLayout(distanceLayoutSteps(p, 4), entry)[0].action, tap(240, 255));
    assert.equal(publicDistance({ ...activity, material: { ...p.material, questions: [] } }, {}), undefined);
  }
  if (p.task === 'tools') {
    const entry = follow.entries[1];
    assert.ok(entry.kind === 'lesson');
    assert.deepEqual(renderLayout(distanceLayoutSteps(p, 1), entry)[0].action, tap(697, 132));
  }
  if (p.task === 'meter') {
    const entry = follow.entries[4];
    assert.ok(entry.kind === 'lesson');
    const lesson = distanceLayoutSteps(p, 4), scale = lesson.picture;
    assert.ok(scale.kind === 'distance');
    assert.deepEqual(scale.items.find(o => o.type === 'ruler')?.marks, [0, 25, 50, 75, 100]);
    entry.frames[0].counts![1] = '三十';
    assert.equal(publicDistance(original, { follow }), undefined);
    const before = follow.entries[3];
    assert.ok(before.kind === 'lesson');
    before.frames[0].counts = ['一', '二', '三', '四'];
    before.frames.at(-1)!.demo = ['4 段，每段 25 厘米。'];
    entry.frames[0].counts = ['二十五', '五十', '七十五', '一百'];
    assert.ok(publicDistance(activity, { follow }));
  }
  if (p.task === 'golomb') {
    const pairs = [[6, 0], [5, 0], [6, 2], [5, 2], [2, 0], [6, 5]];
    for (const [j, [b, a]] of pairs.entries()) {
      const entry = follow.entries[j + 1];
      assert.ok(entry.kind === 'lesson');
      entry.frames.at(-1)!.demo = [b + ' − ' + a + ' = ' + (b - a) + '（厘米）'];
    }
    assert.ok(publicDistance(activity, { follow }));
  }
  for (const i of starts.keys()) for (const { action } of distanceLayoutSteps(p, i).frames) {
    if (!action) continue;
    for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to])
      assert.ok(x >= 0 && x <= 800 && y >= 0 && y <= 340, id);
  }
  expected.set(p.task, values);
  plans[id] = p;
}
assert.equal(expected.size, distanceTasks.length);

const get = (task: DistanceTask) => plans['换题-' + task];
const shape = get('rectangle'), route = get('crossing'), sparse = get('golomb');
assert.ok(shape.task === 'rectangle' && route.task === 'crossing' && sparse.task === 'golomb');
const { points, gap } = rectangle(shape.material, false);
assert.equal((points[1][0] - points[0][0]) / gap, 5);
assert.equal((points[2][1] - points[1][1]) / gap, 3);
const map = crossingMap(route.material);
assert.equal(map.gap, 96);
assert.deepEqual(map.icons.map(p => p.name), ['蚂蚁', '苹果', '乌龟', '小鱼']);
assert.deepEqual(distanceReveal(sparse, 0, 2), ['108.换题-golomb0-4', '108.换题-golomb0-3']);
assert.equal(distanceMark(sparse, 3, encodeSpan(4, 1)), undefined);
assert.equal(distanceMark(get('draw'), 0, encodeSpan(3, 8)), undefined);
assert.equal(distanceMark(get('flag'), 2, encodeMatch(10, 13)), undefined);
for (const [task, extra] of [
  ['cut', { removed: 35 }], ['rectangle', { width: 2 }], ['sides', { shapes: [] }],
  ['longest', { spans: [[0, 8], [1, 9], [0, 7]] }], ['golomb', { ticks: [0, 2, 4, 6] }],
  ['flag', { lengths: [3, 5, 9] }], ['heads', { heights: [5, 6, 7, 8, 9] }],
] as const) {
  const p = get(task);
  assert.equal(publicDistance({ ...p, material: { ...p.material, ...extra } }, {}), undefined, task);
}
const cut = get('cut');
const steps = mathLesson('换题-cut', cut, []).zones[0].explanation!.methods[0].steps;
steps[0].tool = { kind: 'work', board: { mode: 'ruler', instruction: '剪一剪', scene: { kind: 'rope', step: 20 } } };
steps[0].workMoves = [[2]];
assert.ok(distanceBoards(cut, steps));
steps[0].workMoves = [[3]];
assert.ok(!distanceBoards(cut, steps), '主讲还剪了三段');

function operation({ task, material: m }: LengthLessonPlan, i: number, value: string) {
  if ('questions' in m) return encodeMatch(m.questions[i].options.indexOf(value), m.questions[i].options.length);
  switch (task) {
    case 'bench': case 'readings': return checkInk(value === '√');
    case 'boat': return i === 3 ? encodeMatch(1, 4) : checkInk(true);
    case 'fingers': case 'flag': return encodeMatch(+value, 9);
    case 'draw': return encodeSpan(7, 2);
    case 'copy': return encodeSpan(9, 2);
    case 'golomb': return encodeSpan([6, 5, 6, 5, 2, 6][i], [0, 0, 2, 2, 0, 5][i]);
    case 'fit': return encodeMatch([1, 0, 2][i], 3);
    default: throw Error(task);
  }
}

const flag = get('flag');
assert.ok(flag.task === 'flag');
const markSteps = mathLesson('换题-flag', flag, []).zones[0].explanation!.methods[0].steps;
markSteps[0].tool = { kind: 'work', board: { mode: 'ruler', instruction: '摆气球',
  scene: { kind: 'flags', markers: flag.material.markers, end: 8 } } };
markSteps[0].workMoves = [[0, 2]];
assert.ok(distanceBoards(flag, markSteps));
markSteps[0].workMoves = [[0, 9]];
assert.ok(!distanceBoards(flag, markSteps));
markSteps[0].workMoves = [[1, 4]];
assert.ok(!distanceBoards(flag, markSteps), '长度正确，摆的是另一件物品');

const root = await mkdtemp(join(tmpdir(), 'distance-'));
try {
  await withBookActivities(plans, async () => {
    let papers = 0, records = 0;
    for (const [id, p] of Object.entries(plans)) {
      const values = expected.get(p.task)!, old = distanceKeys[p.task], key = old && values.slice(-old.length);
      const writes = printedCells(p).flatMap((at, i) => values[i] === '留白' ? [] : [{ at, text: values[i] }]);
      if (p.task === 'crossing') writes.push(writes[0]);
      assert.deepEqual(distanceAnswers(p, writes, key), values, id);
      if (writes.length) assert.equal(distanceAnswers(p, writes.slice(1), key), undefined, id);
      if (key) assert.equal(distanceAnswers(p, writes), undefined);
      const sheet = mathLesson(id, p, writes), q = sheet.zones[0], a = q.teacher!.activity!;
      if (a.layout === 'lengthLesson' && key) a.distanceKey = key;
      if (p.task === 'crossing') {
        const steps = q.explanation!.methods[0].steps;
        steps[p.starts[1]].write = steps[0].write!.splice(1);
      }
      const rule = squareRule(sheet, id);
      if (!values.length) {
        assert.equal(rule, undefined, id);
        assert.ok(guideOnly(sheet, id), id);
        records++;
        continue;
      }
      assert.ok(rule, id);
      assert.deepEqual([...rule.answers.values()], values, id);
      const b = mathPaper(root, rule);
      const marks = distanceOperation(p.task);
      if (marks) b.items.forEach((v, i) => {
        v.strokes = operation(p, i, values[i]);
        assert.equal(distanceMark(p, i, v.strokes)?.value, values[i], id);
      });
      await b.save();
      const result = await b.submit(marks ? noLook : async () => ({ ok: true, text: values.join('\n'), ms: 1 }));
      assert.ok(result.medal, id);
      papers++;
    }
    assert.deepEqual([papers, records], [41, 12]);
  });
} finally {
  await rm(root, { recursive: true, force: true });
}
