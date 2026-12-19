/** 装包到课本摘要、讲稿预览和逐步播放共用的动手题约定，尤其不把示范的结果当作起手图。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stepWords } from '../src/chalk/kit/guide-script.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { homeworkDemo } from '../src/runtime/context/homework-methods.ts';
import {
  BookExplanationSchema, BookMathToolSchema, explanationProblems, movingSteps, practiceTool, rideAt, shareAt, sharingSteps, type BookExplanation,
} from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8'));
const zones = content.pages.flatMap(p => p.zones.flatMap(z => [z, ...(z.children ?? [])]));
const script = (id: string) => structuredClone(zones.find(z => z.id === id)!.explanation!);
const all = zones.flatMap(z => z.explanation?.methods[0].steps.flatMap((s, i) => {
  if (!s.tool) return [];
  const tool = practiceTool(z.explanation, i);
  assert.ok(tool && BookMathToolSchema.safeParse(tool).success);
  assert.ok(stepWords(s).some(w => w.startsWith('动手「')));
  return [tool.mode];
}) ?? []);
assert.deepEqual(all, ['jump', 'jump', 'groups', 'groups', 'groups', 'jump', 'jump', 'share', 'share', 'share', 'ride']);
const groups = script('76-1.4'), jump = script('76-1.5'), cups = script('80-1.4'), coins = script('81-3.1');
assert.deepEqual(practiceTool(groups, 5), { mode: 'groups', each: 8, from: 8 });
assert.deepEqual(practiceTool(jump, 9), { mode: 'jump', start: 80, stride: 8 });
assert.deepEqual(practiceTool(cups, 0), { mode: 'share', item: 'cup', total: 10, parts: 2, demo: '分成两份' });
assert.deepEqual(practiceTool(coins, 4), { mode: 'share', item: 'counter', total: 32, each: 4 });
assert.equal(practiceTool(coins, 0), undefined);
assert.equal(practiceTool(jump, 3), undefined);
assert.equal(practiceTool(script('76-1.3'), 5)?.mode, 'stair');
delete groups.methods[0].steps[5].tool;
assert.equal(practiceTool(groups, 5), undefined);
check('只在指定入口出现教具，切拼照旧，分物不泄露份数或每份的答案', true);

const demo = cups.methods[1], s = demo.steps;
assert.deepEqual(movingSteps(demo), [0, 1, 2]);
assert.deepEqual(shareAt(s, 0, 0), [0, 0]);
assert.deepEqual(shareAt(s, 0, 1), [1, 1]);
assert.deepEqual(shareAt(s, 1, .5), [3, 3]);
assert.deepEqual(shareAt(s, 1, 1), [5, 5]);
assert.deepEqual(shareAt(s, 2, 0), [5, 5]);
const rows = coins.methods[0].steps;
assert.deepEqual(sharingSteps(coins.methods[0]), [2, 3, 4, 5]);
assert.deepEqual(shareAt(rows, 3, 0), [8]);
assert.deepEqual(shareAt(rows, 3, .5), [8, 8, 5]);
assert.deepEqual(shareAt(rows, 4, 0), [0]);
assert.deepEqual(shareAt(rows, 5, 1), Array(8).fill(4));
assert.match(stepWords(s[0]).join(''), /分 10 个杯子，各盘 1、1 个/);
const hint = homeworkDemo(cups, demo.id, demo.name)!.methods[0].steps;
assert.equal(hint.length, 1);
assert.deepEqual(hint[0].share?.piles, [1, 1]);
assert.doesNotMatch(JSON.stringify(hint), /五个|45|九十/);
check('分杯子轮流放，分圆片逐盘放。换问从空盘重来，作业只借到提示为止', true);

function reject(id: string, start: number, edit: (e: BookExplanation) => void, why: RegExp) {
  const e = script(id);
  edit(e);
  assert.match(explanationProblems(e, []).join(''), why);
  assert.equal(practiceTool(e, start), undefined);
}
reject('76-1.4', 0, e => { e.methods[0].steps[1].groups!.each++; }, /整组/);
reject('76-1.4', 0, e => { e.methods[0].steps[0].partSteps = 3; }, /跨到另一问/);
reject('76-1.5', 9, e => { e.methods[0].steps[10].jump!.label = '+8'; }, /等距/);
reject('76-1.5', 9, e => { e.methods[0].steps[9].tool = { kind: 'jump', start: 5 }; }, /0至100/);
reject('76-1.5', 0, e => { e.methods[0].steps[1].jump!.from = '上0'; }, /连续/);
reject('80-1.4', 0, e => { e.methods[0].steps[0].tool = { kind: 'share', parts: 2, demo: '不存在' }; }, /备选/);
reject('80-1.4', 0, e => { e.methods[1].steps[0].share!.item = 'counter'; }, /相同/);
reject('80-1.4', 0, e => { e.methods[1].steps[0].share!.piles = [5, 5]; }, /提示/);
reject('81-3.1', 2, e => { e.methods[0].steps[2].share!.piles = [8, 0, 0, 0]; }, /提示/);
reject('81-3.1', 2, e => { e.methods[0].steps[2].tool = { kind: 'share', each: 5 }; }, /平均分/);
reject('81-3.1', 2, e => { e.methods[0].steps[3].share!.piles = [8, 8, 7, 8]; }, /分完/);
s[0].share!.piles = [8, 3];
assert.equal(BookExplanationSchema.safeParse(cups).success, false);
assert.equal(BookMathToolSchema.safeParse({ mode: 'share', item: 'cup', total: 10, parts: 2, each: 5 }).success, false);
check('拒绝跨问、错步长、不同组大小、两种分法混写、错讲法、超额分物或分不完的示范', true);

const wheel = script('83-1'), [together, separate] = wheel.methods;
assert.deepEqual(practiceTool(wheel, 0), { mode: 'ride', cabins: 3, each: 4, seats: 2 });
assert.equal(practiceTool(wheel, 3), undefined);
assert.deepEqual(movingSteps(together), [3, 4, 5]);
assert.deepEqual(movingSteps(separate), [1, 2, 3]);
assert.match(stepWords(together.steps[0]).join(''), /动手「换一换」3 舱，每舱 4 人，每车 2 人/);
for (const method of wheel.methods) {
  assert.deepEqual(movingSteps(method), sharingSteps(method));
  assert.deepEqual(rideAt(wheel, method, 0, 1)?.pose, { gathered: false, cars: [[]] });
  assert.deepEqual(rideAt(wheel, method, method.steps.length - 1, 1)?.pose.cars,
    [[0, 0], [0, 0], [1, 1], [1, 1], [2, 2], [2, 2]]);
}
assert.deepEqual(rideAt(wheel, together, 4, .5)?.pose, { gathered: true, cars: [[0, 0], [0, 0]] });
assert.deepEqual(rideAt(wheel, separate, 2, 0)?.pose, { gathered: false, cars: [[0, 0], [0, 0]] });
assert.equal(rideAt(wheel, separate, 2, .3)?.pose.cars.at(-1)?.length, 1);
check('换乘只给出原题条件，示范从整题开始。两种讲法的起点和终点相同，候车顺序不同', true);

reject('83-1', 0, e => { e.targets!.换乘演示[0][3] = 520; }, /试做范围/);
reject('83-1', 0, e => { e.methods[0].steps[0].tool = { kind: 'ride', cabins: 3, each: 4, seats: 2, at: 'constructor' }; }, /图框/);
reject('83-1', 0, e => { e.methods[0].steps[0].tool = { kind: 'ride', cabins: 3, each: 5, seats: 2, at: '换乘演示' }; }, /坐满整车/);
reject('83-1', 0, e => { e.methods[0].steps[0].partSteps = 3; }, /整题开头/);
reject('83-1', 0, e => { e.methods[1].steps[1].ride!.boarded = 10; }, /换乘进度/);
reject('83-1', 0, e => { e.methods[0].steps[4].ride!.gathered = false; }, /换乘进度/);
reject('83-1', 0, e => { e.methods[1].steps.at(-1)!.ride!.boarded = 11; }, /所有人/);
reject('83-1', 0, e => { e.methods[0].steps[4].hintSteps = 2; }, /换乘提示/);
delete together.steps[0].tool;
assert.match(explanationProblems(wheel, []).join(''), /须有整题的换乘教具/);
check('换乘示范不越过遮挡线，不丢人、不重坐，提示不能提前摆完车', true);
done();
