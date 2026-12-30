/** 用二上全册验证孩子端首屏。逐格核对序号、原笔分类、口述配对和跟学入口，题材里的批改列不能随原页下发。 */
import assert from 'node:assert/strict';
import { activities, guides } from './_book-current.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { kidActivity, kidOutline, kidPracticeSummary, paperDetail } from '../src/runtime/journal/book-kid-summary.ts';
import { paperLoader } from '../src/ui/stage/book-paper-load.ts';
import { dependsOnRow } from '../src/schema/book-row-check.ts';
import { answerKind, hasQuestionPair, attachedCell, type BookActivities } from '../src/schema/book-activity.ts';
import { pageCellNames } from '../src/schema/book-reasoning.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { questionName } from '../src/schema/book-division.ts';
import { pageGroups, pageParts, paperNotes } from '../src/schema/book-squares.ts';
import { operationCell, paperFieldIds } from '../src/schema/book-operations.ts';
import { activityEntry, PresentationSchema } from '../src/schema/book-presentation.ts';

assert.deepEqual(kidPracticeSummary([]).activities, {});
const sent = Object.fromEntries(Object.entries(activities).map(([zone, plan]) => [zone, kidActivity(plan)]));
// 课页经 JSON 传输，原页逻辑看到的只有投影后的列，不能回退读取服务端原件。
const kid: BookActivities = JSON.parse(JSON.stringify(sent));
function inspect(plans: BookActivities, zone: string) {
  return withBookActivities(plans, () => {
    const p = plans[zone], groups = pageGroups(zone);
    return {
      name: questionName(zone), printed: pageCellNames(p), notes: paperNotes(zone),
      player: p.player, paperEntry: p.paperEntry, marks: p.marks,
      starts: p.starts.map(start => nextGuideStart(zone, start)), parts: pageParts(zone), groups,
      fields: paperFieldIds(zone, groups), pair: hasQuestionPair(zone),
      cells: p.groups.flat().map(id => {
        const cell = p.page + '.' + id;
        return [answerKind(zone, cell), attachedCell(zone, cell), hasQuestionPair(zone, cell), dependsOnRow(zone, cell), operationCell(zone, id)];
      }),
    };
  });
}

let papers = 0, cells = 0;
for (const [id, p] of Object.entries(activities)) {
  assert.deepEqual(inspect(kid, id), inspect(activities, id), id + ' 原页定位或格型变化');
  const { paper, ...outline } = kid[id];
  assert.deepEqual(paper, p.paper, id + ' 公开卷面变化');
  assert.doesNotMatch(JSON.stringify(outline), /"(?:aliases|example|examples|exclude|target|rooms|bins|pencilCm|knifeCm|answers|operationRules)":/, id);
  if (paper) papers++;
  cells += p.groups.flat().length;
}
assert.equal(papers, 233);
assert.equal(cells, 1637);
for (const id of ['98-1', '95-2', '7-1.1', '11-2']) {
  const p = kid[id];
  assert.ok(p);
  assert.deepEqual('material' in p ? p.material : {}, {}, id + ' 不需要示范分类或答案');
}
const cars = kid['98-2'];
assert.ok(cars.layout === 'practice' && cars.task === 'cars');
for (const plan of Object.values(kid)) {
  assert.ok(plan.pageIndex);
  for (const key of ['material', 'model', 'picture', 'pictures', 'operation', 'flowers', 'leaves', 'gaps', 'parts'])
    assert.ok(!Object.hasOwn(plan, key), '原页无需题型材料 ' + key);
}

// 真实课页只发索引。按题加载失败、过期和重开都不能改变原页的选格、笔迹与撤回规则。
const cold = (): BookActivities => JSON.parse(JSON.stringify(
  Object.fromEntries(Object.entries(activities).map(([id, plan]) => [id, kidOutline(plan)]))));
const brief = cold();
// 还没请求单题时就能选播放器、判断从哪个作答组进入。借用末行的复盘不挤占该行的求助入口。
assert.equal(brief['75-1'].marks?.merge?.length, 11);
assert.deepEqual(brief['76-1.2'].marks?.labels?.map(l => l.before), ['白键', '黑键']);
assert.equal(brief['85-1'].marks?.targets?.length, 3);
assert.equal(brief['85-1'].marks?.links?.length, 12);
const route = brief['85-1'].marks?.next;
assert.ok(route?.length && route.every((next, i) => next === null || next > i));
assert.equal(brief['88-1'].marks?.resume, 'always');
assert.equal(brief['89-4'].marks?.grid?.boxes.length, 3);
assert.equal(brief['76-1.2'].player, 'page');
assert.equal(brief['76-1.3'].player, 'grid');
assert.deepEqual(brief['77-1'].paperEntry, { skipHelp: 9 });
assert.deepEqual(brief['88-1'].paperEntry, { singleHelp: true });
assert.deepEqual(brief['94-2'].paperEntry, { pencilFrom: 11, singleHelp: true });
assert.equal(PresentationSchema.safeParse({ paperEntry: { singleHelp: true, answers: [1] } }).success, false);
assert.equal(PresentationSchema.safeParse({ paperEntry: { pencilFrom: -1 } }).success, false);
{
  const follow = structuredClone(guides['77-1']);
  const [first, second] = follow.entries;
  assert.ok(first.kind === 'lesson' && first.stage && second.kind === 'lesson' && second.stage);
  first.stage.presentation = { paperEntry: { skipHelp: 2 } };
  assert.match(String(activityEntry(follow, brief['77-1'])), /另有答格/);
  first.stage.presentation = { paperEntry: { pencilFrom: 2 } };
  assert.match(String(activityEntry(follow, brief['77-1'])), /作答组/);
  second.stage.presentation = first.stage.presentation;
  assert.match(String(activityEntry(follow, brief['77-1'])), /首问/);
}
for (const [id, plan] of Object.entries(activities)) {
  const entry = activityEntry(guides[id], plan);
  assert.ok(typeof entry !== 'string', id);
  assert.equal(entry.player, brief[id].player, id);
  assert.deepEqual(entry.paperEntry, brief[id].paperEntry, id);
  assert.deepEqual(entry.marks, brief[id].marks, id);
  assert.deepEqual(inspect(brief, id), inspect(kid, id), id);
  assert.equal(brief[id].paper, undefined);
  assert.equal(!!brief[id].paperKey, !!plan.paper);
}
const fetch = globalThis.fetch;
try {
  const id = '76-1.2';
  let count = 0;
  globalThis.fetch = async input => {
    const q = new URL(String(input), 'http://localhost').searchParams;
    assert.equal(q.get('key'), brief[id].paperKey);
    count++;
    if (count === 1) return new Response(null, { status: 404 });
    return Response.json(paperDetail(activities[count === 2 ? '76-1.3' : id]));
  };
  const load = paperLoader('本册', '本代', brief, () => true);
  await assert.rejects(load(id, true), /未就绪/);
  await assert.rejects(load(id, true), /摘要/);
  assert.equal(brief[id].paper, undefined);
  await Promise.all([load(id, true), load(id, true)]);
  await load(id, true);
  assert.equal(count, 3);
  assert.deepEqual(brief[id].paper, kid[id].paper);
  assert.equal(brief['76-1.3'].paper, undefined);
  const old = cold();
  await paperLoader('本册', '旧代', old, () => false)(id, true);
  assert.equal(old[id].paper, undefined);
} finally { globalThis.fetch = fetch; }
