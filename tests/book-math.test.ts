/** 装包到课本摘要、讲稿预览和逐步播放共用的动手题约定，尤其不把示范的结果当作起手图。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stepWords } from '../src/chalk/kit/guide-script.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { homeworkDemo } from '../src/runtime/context/homework-methods.ts';
import {
  arrayAt, BookExplanationSchema, BookMathToolSchema, explanationProblems, groupsAt, markedLightAt, movingSteps, petalsAt, practiceTool, rideAt, shareAt, sharingSteps, type BookExplanation,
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
assert.deepEqual(all, ['groups', 'groups', 'groups', 'groups', 'groups', 'groups',
  'mark', 'mark', 'mark', 'links', 'jump', 'jump', 'mark', 'groups', 'groups', 'groups', 'jump', 'jump', 'petals', 'mark', 'mark', 'mark', 'mark', 'groups', 'share',
  ...Array(7).fill('cards'), 'array', 'array', 'array', 'share', 'share', 'array', 'array', 'array', 'ride']);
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
function gradual(e: BookExplanation, from = 1, to = 5) {
  const [first, next] = e.methods[0].steps;
  first.groups = { each: 6, from: 1, to: 1 };
  next.groups = { each: 6, from, to };
}
const growing = script('76-1.4');
gradual(growing);
assert.deepEqual(practiceTool(growing, 0), { mode: 'groups', each: 6, from: 1 });
assert.deepEqual(sharingSteps(growing.methods[0]), [1]);
const build = growing.methods[0].steps[1].groups!;
assert.deepEqual([0, .22, .44, .66, .88, 1].map(f => groupsAt(build, f)), [1, 2, 3, 4, 5, 5]);
assert.equal(groupsAt({ each: 2, from: 5, to: 1 }, .44), 3);
assert.equal(groupsAt({ each: 2, from: 2, to: 3 }, 0), 3);
reject('76-1.4', 0, e => gradual(e, 2), /前一步/);
reject('76-1.4', 0, e => gradual(e, 1, 1), /提示后/);
reject('76-1.4', 0, e => gradual(e, 1, 13), /12组/);
const cakes = practiceTool(script('79-1.3'), 0);
assert.ok(cakes?.mode === 'mark' && cakes.subject === 'sets' && cakes.items.length === 7);
assert.deepEqual(practiceTool(script('73-4'), 12), { mode: 'groups', each: 7, from: 6 });
assert.equal(practiceTool(script('73-4'), 0), undefined);
assert.equal(practiceTool(script('80-1.3'), 2), undefined);
check('原图横排可圈整组，点阵从一组逐次添到目标，起手不带答案', true);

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

const calendar = script('74-1.2'), piano = script('76-1.2'), pictures = script('79-1.2'), road = script('80-1.1');
const june = practiceTool(calendar, 0), street = practiceTool(road, 0);
assert.ok(june?.mode === 'mark' && june.subject === 'week');
assert.deepEqual(june.days, [7, 7, 7, 7, 2]);
for (const i of [1, 3]) assert.deepEqual(practiceTool(calendar, i), june);
assert.ok(street?.mode === 'mark' && street.trees?.length === 10 && street.items.length === 9);
assert.match(stepWords(road.methods[0].steps[0]).join(''), /10 棵树、9 段路/);
for (const [e, start, subject, n] of [[piano, 0, 'keys', 7], [pictures, 0, 'fish', 6], [pictures, 2, 'blocks', 7]] as const) {
  const tool = practiceTool(e, start);
  assert.ok(tool?.mode === 'mark' && tool.subject === subject && tool.items.length === n);
  assert.deepEqual(Object.keys(tool).sort(), ['box', 'items', 'mode', 'subject']);
}
assert.equal(BookMathToolSchema.safeParse({ ...street, trees: street.trees.slice(1) }).success, false);
assert.equal(BookMathToolSchema.safeParse({ ...june, days: [7, 7, 2, 7, 7] }).success, false);
reject('74-1.2', 0, e => { e.methods[0].steps[1].partSteps = 1; }, /跨到另一问/);
reject('74-1.2', 0, e => {
  const same = e.methods[0].steps[1].tool;
  if (same?.kind === 'mark') same.days![4] = 1;
}, /另一幅图/);
reject('74-1.2', 3, e => { e.methods[0].steps[4].light!.push('第四', '第五'); }, /不足七天/);
reject('76-1.2', 0, e => { e.targets!['组2'][0][0] = 0; }, /排列次序/);
reject('79-1.2', 2, e => { e.methods[0].steps[3].light!.splice(3, 1); }, /漏组/);
reject('79-1.2', 0, e => { e.methods[0].steps[1].light!.push('小鱼六'); }, /重圈/);
reject('80-1.1', 0, e => { e.practiceBottom = 100; }, /试做范围/);
check('七个圈数入口只给原图位置和日历排长，拒绝漏组、乱序、越界和把月末两天数成一周', true);

const pair = pictures.methods[0], path = road.methods[0], weeks = calendar.methods[0];
assert.deepEqual(sharingSteps(weeks), [1, 3]);
assert.deepEqual(sharingSteps(pair), [1, 3]);
assert.deepEqual(movingSteps(pair), [1, 3]);
assert.deepEqual(sharingSteps(path), [1, 2, 3]);
assert.deepEqual(markedLightAt(weeks, 0, 1, 0), ['第一']);
assert.deepEqual(markedLightAt(weeks, 3, 3, .44), ['第一']);
assert.deepEqual(markedLightAt(pair, 0, 1, .3), ['小鱼一', '小鱼二', '小鱼三']);
assert.deepEqual(markedLightAt(pair, 2, 3, .3), ['积木一', '积木二', '积木三', '积木四']);
assert.deepEqual(markedLightAt(pair, 2, 3, .6), pair.steps[3].light);
assert.deepEqual(markedLightAt(path, 0, 2, .44), ['第一', '第二', '第三', '第四']);
assert.equal(markedLightAt(piano.methods[0], 0, 11, .4), undefined);
for (const step of pair.steps) delete step.tool;
assert.deepEqual(movingSteps(pair), []);
assert.equal(practiceTool(pictures, 2), undefined);
check('从本问已圈处接着添，鱼和积木在填式前圈完，原来逐句数的琴键不再拆帧，旧包仍按句播放', true);

const pond = script('74-1.3'), links = practiceTool(pond, 0);
assert.ok(links?.mode === 'links');
assert.deepEqual(links.starts, [0, 2, 4, 6, 8]);
assert.deepEqual(links.leaves.map(a => a.name), ['七乘六', '七乘三', '七乘四', '七乘二', '七乘五']);
assert.deepEqual(links.flowers.map(a => a.name), ['21的莲花', '42的莲花', '35的莲花', '28的莲花', '14的莲花']);
assert.equal(practiceTool(pond, 1), undefined);
for (const start of links.starts) assert.deepEqual(practiceTool(pond, start), links);
assert.equal(BookMathToolSchema.safeParse({ ...links, pairs: [1, 0, 3, 4, 2] }).success, false);
reject('74-1.3', 2, e => { e.methods[0].steps[0].links = [['七乘六', '42的莲花']]; }, /不能提前/);
reject('74-1.3', 0, e => { e.methods[0].steps[9].links![0][1] = '21的莲花'; }, /一对一/);
reject('74-1.3', 0, e => { delete e.targets!['21的莲花']; }, /端点/);
check('五处荷叶共用原图。起手图只给分开的两排端点，提示不提前连出当前一问', true);

const byValue = script('74-1.3'), leaves = byValue.methods[0].steps;
const byValueCue = leaves[0].tool;
assert.ok(byValueCue?.kind === 'links');
const omitted = byValueCue.flowers.pop()!;
for (const s of leaves) for (const pair of s.links ?? []) if (pair[1] === omitted) pair[1] = byValueCue.flowers[0];
assert.equal(practiceTool(byValue, 0), undefined);
byValueCue.shared = true;
const shared = practiceTool(byValue, 8);
assert.ok(shared?.mode === 'links' && shared.leaves.length === 5 && shared.flowers.length === 4);
assert.deepEqual(Object.keys(shared).sort(), ['flowers', 'leaves', 'mode', 'starts']);
for (const s of leaves) for (const pair of s.links ?? []) pair[1] = byValueCue.flowers[0];
assert.equal(practiceTool(byValue, 0), undefined);
check('只有明确声明共用莲花的讲稿允许多对一示范，起手图没有示范线', true);

const plum = script('77-1'), [paint, tens] = plum.methods, petals = practiceTool(plum, 11);
assert.ok(petals?.mode === 'petals' && petals.printed === 1);
assert.deepEqual(petals.starts, [0, 1, 3, 5, 7, 9, 11, 13, 15]);
for (const start of petals.starts) assert.deepEqual(practiceTool(plum, start), petals);
assert.equal(practiceTool(plum, 17), undefined);
assert.deepEqual(sharingSteps(paint), petals.starts.slice(1));
assert.deepEqual(movingSteps(paint), sharingSteps(paint));
assert.deepEqual(petalsAt(plum, paint, 0, 0, 0)?.paint, [511, 0, 0, 0, 0, 0, 0, 0, 0]);
assert.deepEqual(petalsAt(plum, paint, 11, 11, .44)?.paint, [511, 511, 511, 511, 511, 511, 15, 0, 0]);
assert.deepEqual(petalsAt(plum, paint, 11, 12, 0)?.paint, [511, 511, 511, 511, 511, 511, 511, 0, 0]);
assert.equal(petalsAt(plum, tens, 0, 0, 1), undefined);
assert.equal(BookMathToolSchema.safeParse({ ...petals, starts: [...petals.starts.slice(1), 17] }).success, false);
reject('77-1', 1, e => { e.targets!['第二朵的九瓣'].pop(); }, /相同数量的独立花瓣框/);
reject('77-1', 0, e => { e.methods[0].steps[3].tint!.shift(); }, /多染一朵/);
reject('77-1', 0, e => { e.practiceBottom = 190; }, /试做范围/);
for (const [id, key] of [['74-1.3', '21的莲花'], ['77-1', '第二朵的九瓣']]) {
  const e = script(id), zone = zones.find(z => z.id === id)!;
  e.targets![key][0][0] = 0;
  assert.match(explanationProblems(e, zone.regions ?? [], zone.box).join(''), /题区内/);
}
check('从七个九点入只逐瓣染第七朵，换凑十、看积的规律不带入梅花', true);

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

const a = script('81-2'), b = script('82-1');
const [direct, inverse] = a.methods, [sixNine] = b.methods;
const original = { mode: 'array', height: 8, width: 7 };
assert.deepEqual(practiceTool(a, 0), original);
assert.deepEqual(practiceTool(a, 2), { ...original, each: 8 });
assert.deepEqual(practiceTool(a, 4), { ...original, each: 7 });
assert.equal(practiceTool(a, 3), undefined);
for (const start of [0, 1, 3])
  assert.deepEqual(practiceTool(b, start), { mode: 'array', height: 6, width: 9, each: start === 3 ? 6 : 9 });
assert.ok(stepWords(direct.steps[4]).includes('动手「圈一圈」每 7 格一组'));
assert.deepEqual(movingSteps(direct), [1, 3, 5]);
assert.deepEqual(sharingSteps(direct), [1, 3, 5]);
assert.deepEqual(movingSteps(inverse), []);
assert.deepEqual(sharingSteps(sixNine), [2, 4]);
assert.deepEqual(arrayAt(a, direct, 2, 2, 1), { axis: 'column', bands: [0] });
assert.deepEqual(arrayAt(a, direct, 2, 3, .44), { axis: 'column', bands: [0, 1, 2, 3] });
assert.deepEqual(arrayAt(a, direct, 4, 5, 1), { axis: 'row', bands: [0, 1, 2, 3, 4, 5, 6, 7] });
assert.equal(arrayAt(a, inverse, 2, 3, 1), undefined);
assert.deepEqual(arrayAt(b, sixNine, 0, 1, 1), { axis: 'row', bands: [0] });
assert.deepEqual(arrayAt(b, sixNine, 3, 4, 0), { axis: 'column', bands: [0] });
assert.equal(homeworkDemo(a, direct.id, direct.name), null);
const borrowed = homeworkDemo(b, sixNine.id, sixNine.name)!;
assert.equal(borrowed.array, undefined);
assert.equal(borrowed.methods[0].steps[0].tool, undefined);
assert.deepEqual(Object.keys(borrowed.targets!), ['原图第一行', '五十四除以九']);
check('两幅图的六个入口只带图形和题设。圈数随讲词推进，想乘法和作业借图不带整图的圈法', true);

for (const bad of [{ each: 5 }, { width: 1 }, { height: 11 }, { axis: 'column' }, { bands: [1] }])
  assert.equal(BookMathToolSchema.safeParse({ ...original, ...bad }).success, false);
reject('81-2', 0, e => { delete e.array; }, /指定原图/);
reject('81-2', 0, e => { e.array!.columns.reverse(); }, /等分/);
reject('81-2', 0, e => { e.targets!.方格第一行[0][2] -= 6; }, /等分/);
reject('81-2', 0, e => { e.practiceBottom = 210; }, /试做范围/);
reject('81-2', 0, e => { e.methods[0].steps[0].partSteps = 4; }, /跨到另一问/);
reject('81-2', 2, e => { e.methods[0].steps[2].tool = { kind: 'array', each: 7 }; }, /每组格数/);
reject('81-2', 2, e => { e.methods[0].steps[2].light = [...e.array!.columns]; }, /提示/);
reject('81-2', 4, e => { e.methods[0].steps[5].light!.push('方格第一列'); }, /同一方向/);
reject('82-1', 3, e => { e.methods[0].steps[4].light!.push('原图第一列'); }, /重圈/);
reject('82-1', 1, e => { e.methods[0].steps[2].light!.pop(); }, /圈完所有组/);
check('拒绝行列错位、串问、题设和圈法矛盾、提前圈完、横竖混圈、重圈和漏圈', true);
done();
