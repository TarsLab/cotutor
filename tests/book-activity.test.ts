/**
 * 用合成讲稿验证原书触点、逐问备课和独立作答走同一套映射。
 * 批改用临时原页与模拟转录，整册内容另由 scripts/book-activities.ts --check 检查。
 */
import assert from 'node:assert/strict';
import { testSheet } from './_book-answer-sheet.ts';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { gradeSquares } from './_book-judge.ts';
import { squareRule } from '../src/runtime/journal/book-grid-grade.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { blankSizes, gradingRows } from '../src/runtime/journal/book-grade-rules.ts';
import { activityPlan } from '../src/schema/book-activity.ts';
import { isBookCellId } from '../src/schema/regions.ts';
import { activityProblems, GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { gradings, guides, lessonFrames, sources } from './_book-current.ts';
import { pageParts, lessonExtras, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { zonesKidPage, type Zone, type ZonePage } from '../src/schema/index.ts';

// 在同一服务交替打开同题号的两版课，单页热换和回看都不能串用上一次的批改分组。
{
  const zone = '同号题';
  const old = structuredClone(activityPlan('42-2')!);
  const current = { ...old, page: 95, groups: [['新格']] };
  await withBookActivities({ [zone]: old }, async () => {
    const before = gradingRows(zone);
    assert.equal(before.flat().length, 2);
    await withBookActivities({ [zone]: current }, async () => {
      await Promise.resolve();
      assert.deepEqual(gradingRows(zone), [['95.新格']]);
    });
    assert.equal(gradingRows(zone), before);
    withBookActivities({}, () => assert.deepEqual(gradingRows(zone), []));
  });
}

const answers: Record<string, string[]> = {
  '34-1': ['5'], '34-2': ['4'], '34-3': ['12', '8', '4'],
  '42-1': ['2', '二', '5', '五', '2', '二'], '42-2': ['6', '4'],
  '42-3': ['四六二十四', '4×6=24', '24÷4=6'], '42-4': ['4', '四', '4', '6', '六', '6', '5', '五', '5'],
};
const zones = Object.keys(answers);
for (const zone of zones) assert.ok(activityPlan(zone), zone);
assert.equal(zones.flatMap(pageParts).length, 20);
assert.equal(Object.values(answers).flat().length, 25);
function make(zone: string): ZonePage {
  const { page, kind, method, starts } = activityPlan(zone)!;
  const a = GuideActivitySchema.parse(sources[zone]), follow = structuredClone(guides[zone]);
  const ids = a.groups.flat();
  const parts = starts.map((i, index) => ({
    hit: follow.entries[index].hit, focus: '分清第' + i + '个目标', facts: ['核对数量'], needs: '数数', difficulty: '找一组',
    misconception: '把总数当作一组', evidence: '能解释分法',
    approaches: [{ name: '看图', when: '有疑问', check: '指一组', hint: '先看这里', stop: '等孩子说' }],
  }));
  const q: Zone = {
    id: zone, label: zone, kind, box: [100, 100, 900, 600],
    teacher: { prep: [{ method, goal: '整题提示', when: '有疑问', needs: '数数', hint: '指一指', stop: '看一组' }],
      activity: a, grading: gradings[zone], paper: activityPlan(zone)!.paper, teaching: { intent: '能说明理由', parts } },
    regions: ids.map(id => ({ id, kind: 'write', label: id, box: [110, 120, 150, 170], cell: 'blank' })),
    explanation: { follow, methods: [{ id: method, name: method, steps: Array.from({ length: starts.at(-1)! + 1 }, (_, i) => {
      const j = starts.indexOf(i);
      if (j < 0) return { say: '说一说' };
      const write = a.fields[j].filter(n => !a.fields.slice(j + 1).some(row => row.includes(n)))
        .map(n => ({ at: ids[n], text: answers[zone][n] }));
      return { say: '看一看', hit: parts[j].hit, ...(write.length ? { write } : {}) };
    }) }] },
  };
  return { page, zones: [q] };
}

for (const zone of zones) {
  const sheet = make(zone), q = sheet.zones[0];
  const rule = squareRule(sheet, zone);
  assert.ok(rule, zone);
  assert.deepEqual(blankSizes(rule), [zone === '34-3' ? 'wide' : zone === '42-3' ? 'long' : 'square']);
  assert.equal(zonesKidPage(sheet).zones[0].teacher, undefined);
  for (const part of pageParts(zone)) {
    const active = part.cells[0], frames = lessonFrames(zone, part.start);
    const at = (phase: 'write' | typeof frames[number]['phase'], step?: number) => squareContext({
      base: '书', revision: '1'.repeat(16), key: part.key, square: { cell: active, phase, step },
    }, [sheet], { [lessonExtras(zone, 0)[2]]: [[[0, 0]]], [lessonExtras(zone, 2)[2]]: [[[1, 4], [2, 4]]] })!;
    for (const frame of frames) {
      const current = at(frame.phase, frame.step);
      assert.ok(current.where.includes(frame.summary), zone);
      assert.doesNotMatch(current.where, /从左到右各有/);
      assert.deepEqual(current.teacher.filter(x => x.includes('个目标')).length, 1);
      assert.ok(current.teacher.join('').includes('分清第' + part.start + '个目标'));
      assert.doesNotMatch(current.teacher.join(''), /整题提示/);
    }
    const text = at('write').where;
    if (zone === '34-3' && part.start === 6) assert.match(text, /各有0、0、0、0、2、0根，未分22根/);
    if (zone === '42-3' && part.start === 4) assert.match(text, /除法算式/);
  }
  const removed = q.teacher!.teaching!.parts.pop()!;
  assert.equal(squareRule(sheet, zone), undefined);
  q.teacher!.teaching!.parts.push(removed);
  delete q.teacher!.activity;
  assert.equal(squareRule(sheet, zone), undefined, '缺少题面不能批改');
}

// 附卷没有原书区域来约束格名，编译时也要拒绝写字接口无法接收的键。
const unwritable = make('42-3').zones[0];
for (const id of ['42-3.1-附0', '答'.repeat(42), '-空']) {
  unwritable.teacher!.activity!.groups[0][0] = id;
  assert.match(activityProblems(unwritable).join(), /格名不能保存原笔/);
  assert.equal(isBookCellId('47.' + id), false);
}
assert.ok(isBookCellId('47.42-3-1-附0'));
assert.ok(isBookCellId('47.' + '𠀀'.repeat(41)));
assert.equal(isBookCellId('47-42-3-1-附0'), false);

const bad = make('42-3').zones[0];
const activity = bad.teacher!.activity!;
activity.fields.reverse();
assert.match(activityProblems(bad).join(), /当前小问以外/);
activity.fields = [[0], [1], [1]];
assert.match(activityProblems(bad).join(), /遗漏/);
assert.equal(GuideActivitySchema.safeParse({ ...activity, answers: ['24'] }).success, false);
const mismatch = make('42-1');
mismatch.zones[0].explanation!.methods[0].steps[0].write![0].text = '3';
assert.deepEqual([...squareRule(mismatch, '42-1')!.answers.values()], gradings['42-1'].keys, '手改示范不能覆盖随书判据');

const root = await mkdtemp(join(tmpdir(), 'cotutor-activity-'));
try {
  for (const zone of zones) {
    const sheet = make(zone), rule = squareRule(sheet, zone)!;
    const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
      kind: 'book', id: '数学.pdf#' + sheet.page, src: '数学.pdf', title: zone, layout: 'math', pages: [sheet.page],
      cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
    } } }));
    assert.ok(page?.kind === 'book');
    const items = [...rule.answers.keys()].map(cell => ({ cell, strokes: [[[10, 10], [30, 85], [85, 100]]] as [number,number][][] }));
    // 一笔水平的短横和一笔水平的长横组成「二」，两笔都没有竖直位移。
    if (zone === '42-1') items[1].strokes = [[[210, 140], [490, 140]], [[145, 280], [570, 280]]];
    const submit = (text: string) => gradeSquares(root, page, '模拟', async o => {
      assert.doesNotMatch(o.prompt, /四六二十四|24÷|4×6|五六三十/);
      return { ok: true, text, ms: 1 };
    }, items, rule, undefined, undefined, testSheet(rule, items));
    assert.equal((await submit(answers[zone].join('\n'))).verdict, 'pending', '没落笔不能给勋章');
    await updateSheet(root, SQUARES_SOURCE, sheet.page, s => {
      for (const r of items) s.cells[r.cell] = r.strokes;
      return true;
    });
    if (zone === '42-3') {
      assert.deepEqual((await submit('24\n3×8=24\n24÷8=3')).passed, []);
      assert.deepEqual((await submit('四六二十四\n6x4=24\n24÷8=3')).passed, items.slice(0, 2).map(r => r.cell));
      assert.equal((await submit('24 / 6 = 4')).medal, true);
    } else {
      assert.equal((await submit(answers[zone].join('\n'))).medal, true, zone);
    }
    await updateSheet(root, SQUARES_SOURCE, sheet.page, s => { delete s.cells[items[0].cell]; return true; });
    const state = await gradeSquares(root, page, '', async () => { throw new Error('只查凭据'); }, undefined, rule);
    assert.equal(state.medal, false);
    assert.equal(state.passed.length, items.length - 1);
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
