/**
 * 换号、换页和换格名后，用另一套地图、方向牌和读图题交卷。答案手工列出，
 * 让主讲、手势和判题任一处仍按原图工作时都能在这里发现。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { campusAnswers } from '../src/runtime/journal/book-campus-grade.ts';
import { squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { bookActivities, type CampusPlan } from '../src/schema/book-activity.ts';
import { GuideActivitySchema, lessonLayout } from '../src/schema/book-activity-source.ts';
import { campusBoards } from '../src/schema/book-campus-demos.ts';
import { publicCampus } from '../src/schema/book-campus-source.ts';
import { campusLayoutSteps, campusReveal } from '../src/schema/book-campus-steps.ts';
import { campusTasks, type CampusTask } from '../src/schema/book-campus-tasks.ts';
import { initialFollow } from '../src/schema/book-follow.ts';
import { normalizedActivity } from '../src/schema/book-illustration-legacy.ts';
import { drag, swipe, tap } from '../src/schema/book-lesson-story.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { mathLesson, mathPaper, noLook } from './_book-math-paper.ts';

const oldClues = ['北', '还得核对', '还要看别的时候', '再用指南针核对'];
const answers: Record<CampusTask, [string, number[]]> = {
  facing: ['右 左 东', [1, 0, 1]],
  sunrise: ['西 东 南 北 南', [3, 1, 2, 0, 2]],
  record: ['北 东 西 北 南 西 东', []],
  makeCard: ['西 北 东 南', [3, 0, 1, 2]],
  rotate: ['右 上 左 下 西 北 南', [1, 0, 3, 2, 3, 0, 2]],
  map: ['西 北 南', [3, 0, 2]],
  plan: ['体育馆 操场 书屋 多功能厅 教学楼 操场 书屋 多功能厅 操场 教学楼', [3, 4, 5, 2, 1, 4, 5, 2, 4, 1]],
  host: ['', []],
  research: ['', []],
  clues: ['再用指南针核对 还要看别的时候 还得核对 南', [1, 0, 0, 0]],
  floor: ['下边 右上角的蓝三角 右边 东门 广场 南门', [0, 1, 0, 0, 1, 0]],
};

function change({ task, material: m }: CampusPlan) {
  switch (task) {
    case 'facing': return Object.assign(m, { start: '体育馆', aim: '图书馆', toward: ['教学楼', '大门'] });
    case 'sunrise': return Object.assign(m, { name: '小青', event: '日落', needle: '蓝' });
    case 'record': return Object.assign(m, { facing: '南', pairStarts: ['北', '西'] });
    case 'makeCard': return Object.assign(m, { facing: '西', spin: 1 });
    case 'rotate': return Object.assign(m, { tops: ['南', '西', '北', '东'], given: '南', target: '西', spin: 1,
      fill: { direction: '东', side: '上' } });
    case 'map': return Object.assign(m, { top: '东', spin: 1 });
    case 'plan':
      m.sites[5].name = '书屋';
      m.places = ['体育馆', '操场', '书屋', '多功能厅', '教学楼'];
      m.routes = [['操场', '书屋', '多功能厅'], ['操场', '教学楼']];
      return;
    case 'host':
      m.paths[2] = ['教学楼', '操场', '大门'];
      m.paths[3] = ['操场', '体育馆', '食堂'];
      return;
    case 'research': return Object.assign(m, { sign: '花园', turn: -1, landmarks: ['喷泉', '操场'] });
    case 'clues':
      for (const item of m.items.reverse()) item.options.reverse();
      m.items[3].ask = '在北半球，面向认准的北极星，身后大约是哪边？';
      return;
    case 'floor':
      Object.assign(m, { room: '体育教室', arrow: '右', sideExit: '东门', marker: '蓝', outside: '广场' });
      m.items[0].ask = '体育教室在走廊哪一边？';
      m.items[1].options = ['红箭头', '右上角的蓝三角'];
      m.items[2].ask = '体育教室外的箭头指向哪边？';
      m.items[3] = { ask: '沿箭头走到哪扇门？', options: ['东门', '南门'] };
      m.items[4] = { ask: '门外画着什么？', options: ['花园', '广场'] };
      m.items[5].options = ['南门', '东门'];
  }
}

const plans: Record<string, CampusPlan> = {};
for (const [zone, original] of Object.entries(bookActivities())) {
  if (original.layout !== 'campus') continue;
  const p = structuredClone(original), id = '换题-' + p.task;
  p.page = 108;
  p.groups = p.groups.map((row, i) => row.map((_, j) => id + i + '-' + j));
  if (p.notes) p.notes = p.notes.map((_, j) => id + '记' + j);
  change(p);
  assert.notDeepEqual(p.material, original.material, id);
  const { page, kind, method, starts, ...source } = p;
  const solution = answers[p.task][0], values = solution ? solution.split(' ') : [];
  const privatePart = p.task === 'clues' ? { clueAnswers: values } : {};
  const activity = { ...source, ...privatePart };
  assert.ok(GuideActivitySchema.safeParse(activity).success, id);
  assert.deepEqual(publicCampus(activity, {}), source, id);
  assert.deepEqual(lessonLayout(activity)?.fields, p.fields);
  assert.equal(publicCampus({ ...activity, material: { ...p.material, answers: values } }, {}), undefined);
  const missing = { ...source, material: undefined }, foreign = normalizedActivity(id, missing);
  assert.ok(foreign.layout === 'campus' && !publicCampus(foreign, {}));
  const fallback = p.task === 'clues' ? { clueAnswers: oldClues } : {};
  assert.deepEqual(normalizedActivity(zone, missing), { ...source, material: original.material, ...fallback });
  const follow = initialFollow(zone, mathLesson(zone, original, []).zones[0].explanation!);
  assert.ok(publicCampus({ ...original, ...fallback }, { follow }), zone);
  if (p.task !== 'research') assert.equal(publicCampus(activity, { follow }), undefined, id + ' 沿用了旧示范');
  if (p.task === 'clues') {
    assert.equal(publicCampus(source, {}), undefined);
    assert.equal(publicCampus({ ...source, clueAnswers: oldClues }, {}), undefined);
    assert.equal(campusAnswers(p, []), undefined);
  }
  const writes = p.task === 'record' ? p.groups.flat().map((at, i) => ({ at, text: values[i] })) : [];
  assert.deepEqual(campusAnswers(p, writes, privatePart.clueAnswers), values, id);
  if (writes.length) assert.equal(campusAnswers(p, writes.slice(1)), undefined);
  for (const i of starts.keys()) {
    for (const { action } of campusLayoutSteps(p, i).frames) {
      if (!action) continue;
      for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to])
        assert.ok(x >= 18 && x <= 782 && y >= 18 && y <= 322, id);
    }
  }
  plans[id] = p;
}
assert.equal(Object.keys(plans).length, campusTasks.length);

const get = (task: CampusTask) => plans['换题-' + task];
const picture = (task: CampusTask, i: number) => {
  const { picture } = campusLayoutSteps(get(task), i);
  assert.ok(picture.kind === 'campus');
  return picture;
};
const act = (task: CampusTask, i: number, j = 0) => campusLayoutSteps(get(task), i).frames[j].action;
const turn = picture('facing', 2);
assert.ok(turn.view === 'turn' && turn.hand === 1);
assert.deepEqual(turn.turns, [1, 0]);
const sun = picture('sunrise', 1);
assert.ok(sun.view === 'body' && sun.face === 3);
const needle = picture('sunrise', 3);
assert.ok(needle.view === 'tool' && needle.needle === 2);
assert.deepEqual(act('makeCard', 2), drag([295, 170], [400, 65]));
assert.deepEqual(act('map', 2), drag([295, 170], [400, 65]));
assert.deepEqual(act('rotate', 7), swipe([400, 65], [400, 275]));
assert.deepEqual(campusReveal(get('rotate'), 7, 1), ['108.换题-rotate0-3', '108.换题-rotate1-0']);
assert.deepEqual(act('host', 3, 1), swipe([146, 170], [146, 52]));
assert.deepEqual(act('research', 1, 1), drag([489, 170], [590, 69]));
assert.deepEqual(act('clues', 1), tap(254, 147));
assert.deepEqual(act('clues', 4), tap(415, 143));
assert.deepEqual(act('floor', 3), swipe([71, 195], [711, 162]));

// 填牌时先写对边，若目标字还在侧边，原来的四张牌还没有哪张得到提示。
const rotated = structuredClone(get('rotate'));
assert.ok(rotated.task === 'rotate');
rotated.material.fill.direction = '南';
assert.deepEqual(campusReveal(rotated, 7, 1), ['108.换题-rotate1-0']);
assert.deepEqual(campusReveal(rotated, 7, 2), ['108.换题-rotate0-0', '108.换题-rotate1-0', '108.换题-rotate1-2']);

const plan = get('plan');
assert.ok(plan.task === 'plan');
const m = plan.material;
assert.deepEqual(act('plan', 2), swipe([146, 170], [400, 170]));
for (const routes of [
  [['教学楼', '书屋', '多功能厅'], ['操场', '教学楼']],
  [['操场', '书屋', '操场'], ['操场', '教学楼']],
  [['操场', '书屋', '多功能厅'], ['操场', '花园']],
]) assert.equal(publicCampus({ ...plan, material: { ...m, routes } }, {}), undefined);
const steps = mathLesson('换题-plan', plan, []).zones[0].explanation!.methods[0].steps;
steps[0].tool = { kind: 'work', board: { mode: 'route', instruction: '摆地点',
  map: { kind: 'plan', places: [...m.places].reverse() } } };
steps[0].workMoves = [[4, 3]];
assert.ok(campusBoards(plan, steps));
steps[0].workMoves = [[4, 5]];
assert.ok(!campusBoards(plan, steps), '主讲把出发地点摆到了对面');

const points = m.sites.map<[number, number, string]>(({ name }, j) =>
  [160 + 380 * (j % 3), 100 + 250 * Math.floor(j / 3), name]).reverse();
const route = steps[plan.starts[2]];
route.tool = { kind: 'work', board: { mode: 'route', instruction: '出发', map: { kind: 'walk', view: 'campus', points } } };
steps[0].workMoves = [[4, 3]];
route.workMoves = [[5], [4], [3]];
assert.ok(campusBoards(plan, steps), '主讲图按另一种顺序编号');
route.workMoves[2] = [7];
assert.ok(!campusBoards(plan, steps), '第三站走错了');
route.workMoves[2] = [3];
points[3][0] = 70;
assert.ok(!campusBoards(plan, steps), '地名没变，位置变了');

// 验证同页换题后实际存下的点击，不允许后台根据题型沿用原答案。
const root = await mkdtemp(join(tmpdir(), 'campus-'));
try {
  await withBookActivities(plans, async () => {
    for (const [id, p] of Object.entries(plans)) {
      const [words, choices] = answers[p.task], values = words.split(' ');
      const writes = p.task === 'record' ? p.groups.flat().map((at, i) => ({ at, text: values[i] })) : [];
      const sheet = mathLesson(id, p, writes);
      const a = sheet.zones[0].teacher!.activity!;
      if (a.layout === 'campus' && a.task === 'clues') a.clueAnswers = values;
      const rule = squareRule(sheet, id);
      if (!p.groups.length) {
        assert.equal(rule, undefined, id);
        continue;
      }
      assert.ok(rule, id);
      const b = mathPaper(root, rule);
      if (p.task === 'record') {
        await b.save();
        assert.ok((await b.submit(async () => ({ ok: true, text: [...'北东西东西南北'].join('\n'), ms: 1 }))).medal);
        continue;
      }
      b.items.forEach((item, i) => { item.strokes = encodeMatch(choices[i], 9); });
      const item = b.items[0], correct = item.strokes;
      item.strokes = encodeMatch(choices[0] ? 0 : 1, 9);
      await b.save();
      assert.deepEqual((await b.submit(noLook)).corrections, [item.cell], id);
      item.strokes = correct;
      await b.save([item]);
      assert.ok((await b.submit(noLook, [item])).medal, id);
    }
  });
} finally {
  await rm(root, { recursive: true, force: true });
}
